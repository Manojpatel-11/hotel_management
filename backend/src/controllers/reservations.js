const { Reservation, Stay } = require('../models');
const { createReservation } = require('../services/reservations');
const { assertHotelAccess } = require('../utils/access');

async function create(req, res) {
  const reservation = await createReservation({ ...req.body, guestId: req.user._id });
  res.status(201).json({ success: true, data: reservation });
}

async function mine(req, res) {
  const reservations = await Reservation.find({ guestId: req.user._id })
    .populate('hotelId', 'name city')
    .populate('roomTypeId', 'name basePricePerNight')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: reservations });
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
