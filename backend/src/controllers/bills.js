const { Bill, Stay, Reservation, RoomType } = require('../models');

async function getByStay(req, res) {
  const stay = await Stay.findById(req.params.stayId);
  if (!stay) return res.status(404).json({ success: false, message: 'Stay not found.' });
  const reservation = await Reservation.findById(stay.reservationId);
  if (req.user.role === 'guest' && !reservation.guestId.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: 'You can only view your own bill.' });
  }
  const bill = await Bill.findOne({ stayId: stay._id });
  if (!bill) return res.status(404).json({ success: false, message: 'Bill has not been issued yet.' });
  res.json({ success: true, data: bill });
}

async function addExtraCharge(req, res) {
  const bill = await Bill.findOne({ stayId: req.params.stayId });
  if (!bill) return res.status(404).json({ success: false, message: 'Bill not found. Check out the stay first.' });
  const reservation = await Reservation.findById(bill.reservationId);
  if (bill.paymentStatus === 'paid') return res.status(400).json({ success: false, message: 'A paid bill cannot be changed.' });
  const label = String(req.body.label || '').trim();
  const amount = Number(req.body.amount);
  if (!label || !Number.isFinite(amount) || amount < 0) {
    return res.status(400).json({ success: false, message: 'Enter a charge label and a non-negative amount.' });
  }
  bill.extraCharges.push({ label, amount });
  const roomType = await RoomType.findById(reservation.roomTypeId);
  const stay = await Stay.findById(bill.stayId);
  const checkOut = stay.actualCheckOut || new Date();
  const nights = Math.max(1, Math.ceil((checkOut - stay.actualCheckIn) / 86400000));
  bill.roomCharges = nights * roomType.basePricePerNight;
  const subtotal = bill.roomCharges + bill.extraCharges.reduce((sum, charge) => sum + charge.amount, 0);
  bill.tax = Math.round(subtotal * 0.12 * 100) / 100;
  bill.totalAmount = Math.round((subtotal + bill.tax) * 100) / 100;
  await bill.save();
  res.json({ success: true, data: bill });
}

async function markPaid(req, res) {
  const existing = await Bill.findOne({ stayId: req.params.stayId });
  if (!existing) return res.status(404).json({ success: false, message: 'Bill not found.' });
  const bill = await Bill.findOneAndUpdate({ _id: existing._id }, { paymentStatus: 'paid' }, { returnDocument: 'after' });
  res.json({ success: true, data: bill });
}

module.exports = { getByStay, addExtraCharge, markPaid };
