const mongoose = require('mongoose');
const { Room, Reservation, RoomType, Stay, Bill } = require('../models');

function transactionUnsupported(error) {
  return error.code === 20 || error.codeName === 'IllegalOperation' ||
    /transaction numbers are only allowed|does not support transactions|replica set/i.test(error.message || '');
}

async function checkIn(req, res) {
  const { reservationId, roomId } = req.body;
  const reservation = await Reservation.findById(reservationId);
  if (!reservation) return res.status(404).json({ success: false, message: 'Reservation not found.' });
  if (reservation.status !== 'confirmed') return res.status(400).json({ success: false, message: 'Only confirmed reservations can be checked in.' });

  const room = await Room.findOne({ _id: roomId, hotelId: reservation.hotelId, roomTypeId: reservation.roomTypeId, status: 'available' });
  if (!room) return res.status(400).json({ success: false, message: 'Select an available room of the reserved room type.' });

  const session = await mongoose.startSession();
  try {
    let stay;
    const checkInTransaction = async (transactionSession) => {
      const updatedRoom = await Room.findOneAndUpdate(
        { _id: roomId, hotelId: reservation.hotelId, roomTypeId: reservation.roomTypeId, status: 'available' },
        { status: 'occupied' },
        { returnDocument: 'after', session: transactionSession }
      );
      if (!updatedRoom) {
        const error = new Error('That room is no longer available. Refresh and try again.');
        error.status = 409;
        throw error;
      }
      const [createdStay] = await Stay.create([{ reservationId, roomId, checkedInBy: req.user._id }], { session: transactionSession });
      const result = await Reservation.updateOne({ _id: reservationId, status: 'confirmed' }, { status: 'checked_in' }, { session: transactionSession });
      if (result.modifiedCount !== 1) {
        const error = new Error('This reservation has already been checked in.');
        error.status = 409;
        throw error;
      }
      return createdStay;
    };
    try {
      await session.withTransaction(async () => { stay = await checkInTransaction(session); });
    } catch (error) {
      if (!transactionUnsupported(error)) throw error;
      // Standalone MongoDB fallback uses an atomic room claim but cannot make the whole workflow transactional.
      stay = await checkInTransaction(null);
    }
    res.status(201).json({ success: true, data: stay });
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
      const room = await Room.findById(stay.roomId).session(transactionSession);
      const roomType = await RoomType.findById(reservation.roomTypeId).session(transactionSession);
      const now = new Date();
      stay.actualCheckOut = now;
      stay.checkedOutBy = req.user._id;
      await stay.save({ session: transactionSession });
      reservation.status = 'checked_out';
      await reservation.save({ session: transactionSession });
      room.status = 'available';
      await room.save({ session: transactionSession });

      const nights = Math.max(1, Math.ceil((now - stay.actualCheckIn) / 86400000));
      const roomCharges = nights * roomType.basePricePerNight;
      const existing = await Bill.findOne({ stayId: stay._id }).session(transactionSession);
      const extraCharges = existing ? existing.extraCharges : [];
      const subtotal = roomCharges + extraCharges.reduce((sum, charge) => sum + charge.amount, 0);
      return Bill.findOneAndUpdate(
        { stayId: stay._id },
        { reservationId: reservation._id, roomCharges, extraCharges, tax: Math.round(subtotal * 0.12 * 100) / 100, totalAmount: Math.round(subtotal * 1.12 * 100) / 100, issuedAt: now },
        { returnDocument: 'after', upsert: true, runValidators: true, session: transactionSession, setDefaultsOnInsert: true }
      );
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

async function active(req, res) {
  const stays = await Stay.find({ actualCheckOut: { $exists: false } })
    .populate({ path: 'reservationId', populate: [{ path: 'guestId', select: 'name email' }, { path: 'hotelId', select: 'name' }, { path: 'roomTypeId', select: 'name' }] })
    .populate('roomId', 'roomNumber floor');
  res.json({ success: true, data: stays });
}

module.exports = { checkIn, checkOut, active };
