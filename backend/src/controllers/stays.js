const mongoose = require('mongoose');
const { Hotel, Room, Reservation, RoomType, Stay, Bill, Notification } = require('../models');

function transactionUnsupported(error) {
  return error.code === 20 || error.codeName === 'IllegalOperation' ||
    /transaction numbers are only allowed|does not support transactions|replica set/i.test(error.message || '');
}

async function checkIn(req, res) {
  const { reservationId, roomId } = req.body;
  const reservation = await Reservation.findById(reservationId).populate('hotelId', 'name');
  if (!reservation) return res.status(404).json({ success: false, message: 'Reservation not found.' });
  if (reservation.status !== 'confirmed') {
    return res.status(400).json({ success: false, message: 'Only confirmed reservations can be checked in.' });
  }

  const room = await Room.findOne({ _id: roomId, hotelId: reservation.hotelId._id || reservation.hotelId, roomTypeId: reservation.roomTypeId, status: 'available' });
  if (!room) return res.status(400).json({ success: false, message: 'Select an available room of the reserved room type.' });

  const session = await mongoose.startSession();
  try {
    let stay;
    const hotelId = reservation.hotelId._id || reservation.hotelId;
    const hotelName = reservation.hotelId?.name || 'your hotel';
    const checkInTransaction = async (transactionSession) => {
      const updatedRoom = await Room.findOneAndUpdate(
        { _id: roomId, hotelId, roomTypeId: reservation.roomTypeId, status: 'available' },
        { status: 'occupied' },
        { returnDocument: 'after', session: transactionSession }
      );
      if (!updatedRoom) {
        const error = new Error('That room is no longer available. Refresh and try again.');
        error.status = 409;
        throw error;
      }
      const [createdStay] = await Stay.create(
        [{ reservationId, roomId: updatedRoom._id, actualCheckIn: new Date(), checkedInBy: req.user._id }],
        { session: transactionSession }
      );
      const result = await Reservation.updateOne(
        { _id: reservationId, status: 'confirmed' },
        { status: 'checked_in' },
        { session: transactionSession }
      );
      if (result.modifiedCount !== 1) {
        const error = new Error('This reservation has already been checked in.');
        error.status = 409;
        throw error;
      }
      await Notification.create([{
        userId: reservation.guestId,
        reservationId: reservation._id,
        stayId: createdStay._id,
        type: 'checked_in',
        title: `Checked in to Room ${updatedRoom.roomNumber}`,
        message: `${req.user.name} (${req.user.role === 'admin' ? 'Admin' : 'Front desk'}) checked you in to ${hotelName}, Room ${updatedRoom.roomNumber} (${reservation.bookingCode}).`
      }], { session: transactionSession });
      return createdStay;
    };
    try {
      await session.withTransaction(async () => { stay = await checkInTransaction(session); });
    } catch (error) {
      if (!transactionUnsupported(error)) throw error;
      // Standalone MongoDB fallback uses an atomic room claim but cannot make the whole workflow transactional.
      stay = await checkInTransaction(null);
    }
    const populatedStay = await Stay.findById(stay._id)
      .populate('roomId', 'roomNumber floor')
      .populate('checkedInBy', 'name role');
    res.status(201).json({ success: true, data: populatedStay });
  } finally {
    await session.endSession();
  }
}

async function checkOut(req, res) {
  const session = await mongoose.startSession();
  try {
    let bill;
    const checkOutTransaction = async (transactionSession) => {
      const stay = await Stay.findById(req.params.stayId).session(transactionSession);
      if (!stay) {
        const error = new Error('Stay not found.');
        error.status = 404;
        throw error;
      }
      if (stay.actualCheckOut) {
        const error = new Error('This stay has already been checked out.');
        error.status = 400;
        throw error;
      }
      const reservation = await Reservation.findById(stay.reservationId).session(transactionSession);
      if (!reservation) {
        const error = new Error('Reservation not found.');
        error.status = 404;
        throw error;
      }
      const hotel = await Hotel.findById(reservation.hotelId).session(transactionSession);
      const room = await Room.findById(stay.roomId).session(transactionSession);
      const roomType = await RoomType.findById(reservation.roomTypeId).session(transactionSession);
      const now = new Date();
      stay.actualCheckOut = now;
      stay.checkedOutBy = req.user._id;
      await stay.save({ session: transactionSession });
      reservation.status = 'checked_out';
      await reservation.save({ session: transactionSession });
      if (room) {
        room.status = 'available';
        await room.save({ session: transactionSession });
      }

      const nights = Math.max(1, Math.ceil((now - stay.actualCheckIn) / 86400000));
      const roomCharges = nights * roomType.basePricePerNight;
      const existing = await Bill.findOne({ stayId: stay._id }).session(transactionSession);
      const extraCharges = existing ? existing.extraCharges : [];
      const subtotal = roomCharges + extraCharges.reduce((sum, charge) => sum + charge.amount, 0);
      const totalAmount = Math.round(subtotal * 1.12 * 100) / 100;
      const generatedBill = await Bill.findOneAndUpdate(
        { stayId: stay._id },
        { reservationId: reservation._id, roomCharges, extraCharges, tax: Math.round(subtotal * 0.12 * 100) / 100, totalAmount, issuedAt: now },
        { returnDocument: 'after', upsert: true, runValidators: true, session: transactionSession, setDefaultsOnInsert: true }
      );
      await Notification.create([{
        userId: reservation.guestId,
        reservationId: reservation._id,
        stayId: stay._id,
        type: 'checked_out',
        title: `Checked out · Bill $${totalAmount.toFixed(2)} ready`,
        message: `${req.user.name} (${req.user.role === 'admin' ? 'Admin' : 'Front desk'}) checked you out from ${hotel?.name || 'your hotel'}${room?.roomNumber ? `, Room ${room.roomNumber}` : ''} (${reservation.bookingCode}). Your bill of $${totalAmount.toFixed(2)} has been generated.`
      }], { session: transactionSession });
      return generatedBill;
    };
    try {
      await session.withTransaction(async () => { bill = await checkOutTransaction(session); });
    } catch (error) {
      if (!transactionUnsupported(error)) throw error;
      // Standalone MongoDB fallback keeps the workflow usable, but each update is not an atomic group.
      bill = await checkOutTransaction(null);
    }
    res.json({ success: true, data: bill });
  } finally {
    await session.endSession();
  }
}

async function list(req, res) {
  const filter = {};
  if (req.query.status === 'active') filter.actualCheckOut = { $exists: false };
  if (req.query.status === 'checked_out') filter.actualCheckOut = { $exists: true };

  const stays = await Stay.find(filter)
    .populate({
      path: 'reservationId',
      populate: [
        { path: 'guestId', select: 'name email' },
        { path: 'hotelId', select: 'name city' },
        { path: 'roomTypeId', select: 'name basePricePerNight' }
      ]
    })
    .populate('roomId', 'roomNumber floor')
    .populate('checkedInBy', 'name role')
    .populate('checkedOutBy', 'name role')
    .sort({ updatedAt: -1 })
    .lean();

  const stayIds = stays.map((stay) => stay._id);
  const bills = stayIds.length ? await Bill.find({ stayId: { $in: stayIds } }).lean() : [];
  const billByStay = new Map(bills.map((bill) => [String(bill.stayId), bill]));
  const data = stays.map((stay) => ({ ...stay, bill: billByStay.get(String(stay._id)) || null }));
  res.json({ success: true, data });
}

async function active(req, res) {
  const stays = await Stay.find({ actualCheckOut: { $exists: false } })
    .populate({ path: 'reservationId', populate: [{ path: 'guestId', select: 'name email' }, { path: 'hotelId', select: 'name' }, { path: 'roomTypeId', select: 'name' }] })
    .populate('roomId', 'roomNumber floor')
    .populate('checkedInBy', 'name role')
    .sort({ actualCheckIn: -1 });
  res.json({ success: true, data: stays });
}

module.exports = { checkIn, checkOut, active, list };
