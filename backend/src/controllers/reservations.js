const { Reservation, Stay, Bill } = require('../models');
const { createReservation } = require('../services/reservations');
const { assertHotelAccess } = require('../utils/access');

async function create(req, res) {
  const reservation = await createReservation({ ...req.body, guestId: req.user._id });
  res.status(201).json({ success: true, data: reservation });
}

async function mine(req, res) {
  const reservations = await Reservation.find({ guestId: req.user._id })
    .populate('hotelId', 'name city address')
    .populate('roomTypeId', 'name basePricePerNight')
    .sort({ createdAt: -1 })
    .lean();

  const reservationIds = reservations.map((reservation) => reservation._id);
  const [stays, bills] = reservationIds.length
    ? await Promise.all([
      Stay.find({ reservationId: { $in: reservationIds } })
        .populate('roomId', 'roomNumber floor')
        .populate('checkedInBy', 'name role')
        .populate('checkedOutBy', 'name role')
        .lean(),
      Bill.find({ reservationId: { $in: reservationIds } }).lean()
    ])
    : [[], []];

  const stayByReservation = new Map(stays.map((stay) => [String(stay.reservationId), stay]));
  const billByReservation = new Map(bills.map((bill) => [String(bill.reservationId), bill]));
  const data = reservations.map((reservation) => ({
    ...reservation,
    stay: stayByReservation.get(String(reservation._id)) || null,
    bill: billByReservation.get(String(reservation._id)) || null
  }));
  res.json({ success: true, data });
}

async function stayForReservation(req, res) {
  const reservation = await Reservation.findById(req.params.id);
  if (!reservation) return res.status(404).json({ success: false, message: 'Reservation not found.' });
  if (req.user.role === 'guest' && !reservation.guestId.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'You can only view your own stay.' });
  }
  const stay = await Stay.findOne({ reservationId: reservation._id });
  if (!stay) return res.status(404).json({ success: false, message: 'No stay has been recorded for this reservation.' });
  res.json({ success: true, data: stay });
}

async function cancel(req, res) {
  const reservation = await Reservation.findById(req.params.id);
  if (!reservation) return res.status(404).json({ success: false, message: 'Reservation not found.' });
  if (req.user.role === 'guest' && !reservation.guestId.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'You can only cancel your own reservation.' });
  }
  assertHotelAccess(req, reservation.hotelId);
  if (reservation.status !== 'confirmed') {
    return res.status(400).json({ success: false, message: 'Only confirmed reservations can be cancelled.' });
  }
  reservation.status = 'cancelled';
  await reservation.save();
  res.json({ success: true, data: reservation });
}

module.exports = { create, mine, stayForReservation, cancel };
