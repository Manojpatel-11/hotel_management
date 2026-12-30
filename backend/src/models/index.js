const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['admin', 'front_desk', 'guest'], default: 'guest' },
  assignedHotel: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel' }
}, { timestamps: true });

const hotelSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  address: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  amenities: [{ type: String, trim: true }]
}, { timestamps: true });

const roomTypeSchema = new mongoose.Schema({
  hotelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true, index: true },
  name: { type: String, required: true, trim: true },
  capacity: { type: Number, required: true, min: 1 },
  basePricePerNight: { type: Number, required: true, min: 0 },
  amenities: [{ type: String, trim: true }],
  bookingLockVersion: { type: Number, default: 0, select: false }
}, { timestamps: true });

const roomSchema = new mongoose.Schema({
  hotelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true, index: true },
  roomTypeId: { type: mongoose.Schema.Types.ObjectId, ref: 'RoomType', required: true, index: true },
  roomNumber: { type: String, required: true, trim: true },
  floor: { type: Number, required: true },
  status: { type: String, enum: ['available', 'occupied', 'maintenance'], default: 'available' }
}, { timestamps: true });
roomSchema.index({ hotelId: 1, roomNumber: 1 }, { unique: true });

const reservationSchema = new mongoose.Schema({
  bookingCode: { type: String, required: true, unique: true, index: true },
  guestId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  hotelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true, index: true },
  roomTypeId: { type: mongoose.Schema.Types.ObjectId, ref: 'RoomType', required: true, index: true },
  checkInDate: { type: Date, required: true },
  checkOutDate: { type: Date, required: true },
  guestsCount: { type: Number, required: true, min: 1 },
  totalEstimatedPrice: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ['confirmed', 'checked_in', 'checked_out', 'cancelled'],
    default: 'confirmed',
    index: true
  }
}, { timestamps: true });

const staySchema = new mongoose.Schema({
  reservationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation', required: true, unique: true },
  roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
  actualCheckIn: { type: Date, default: Date.now },
  actualCheckOut: { type: Date },
  checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  checkedOutBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

const billSchema = new mongoose.Schema({
  stayId: { type: mongoose.Schema.Types.ObjectId, ref: 'Stay', required: true, unique: true },
  reservationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation', required: true },
  roomCharges: { type: Number, required: true, min: 0 },
  extraCharges: [{
    label: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 }
  }],
  tax: { type: Number, required: true, min: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  paymentStatus: { type: String, enum: ['pending', 'paid'], default: 'pending' },
  issuedAt: { type: Date, default: Date.now }
}, { timestamps: true });

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  reservationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation' },
  stayId: { type: mongoose.Schema.Types.ObjectId, ref: 'Stay' },
  type: { type: String, enum: ['checked_in', 'checked_out'], required: true },
  title: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  read: { type: Boolean, default: false, index: true }
}, { timestamps: true });

module.exports = {
  User: mongoose.models.User || mongoose.model('User', userSchema),
  Hotel: mongoose.models.Hotel || mongoose.model('Hotel', hotelSchema),
  RoomType: mongoose.models.RoomType || mongoose.model('RoomType', roomTypeSchema),
  Room: mongoose.models.Room || mongoose.model('Room', roomSchema),
  Reservation: mongoose.models.Reservation || mongoose.model('Reservation', reservationSchema),
  Stay: mongoose.models.Stay || mongoose.model('Stay', staySchema),
  Bill: mongoose.models.Bill || mongoose.model('Bill', billSchema),
  Notification: mongoose.models.Notification || mongoose.model('Notification', notificationSchema)
};
