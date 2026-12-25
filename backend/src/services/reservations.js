const crypto = require('crypto');
const mongoose = require('mongoose');
const { Hotel, RoomType, Room, Reservation } = require('../models');

function validateStayDates(checkIn, checkOut) {
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start || start < today) {
    const error = new Error('Check-out must be after check-in, and check-in cannot be in the past.');
    error.status = 400;
    throw error;
  }
  return { start, end };
}

async function countAvailability(roomTypeId, start, end, session) {
  const options = session ? { session } : {};
  const [totalInventory, bookedCount] = await Promise.all([
    Room.countDocuments({ roomTypeId, status: { $ne: 'maintenance' } }, options),
    Reservation.countDocuments({
      roomTypeId,
      status: { $in: ['confirmed', 'checked_in'] },
      checkInDate: { $lt: end },
      checkOutDate: { $gt: start }
    }, options)
  ]);
  return { totalInventory, bookedCount, remaining: Math.max(0, totalInventory - bookedCount) };
}

function isTransactionUnsupported(error) {
  return error.code === 20 || error.codeName === 'IllegalOperation' ||
    /transaction numbers are only allowed|does not support transactions|replica set/i.test(error.message || '');
}

async function createReservation({ guestId, hotelId, roomTypeId, checkInDate, checkOutDate, guestsCount }) {
  const { start, end } = validateStayDates(checkInDate, checkOutDate);
  const [hotel, roomType] = await Promise.all([
    Hotel.findById(hotelId),
    RoomType.findOne({ _id: roomTypeId, hotelId })
  ]);
  if (!hotel || !roomType) {
    const error = new Error('The selected hotel or room type was not found.');
    error.status = 404;
    throw error;
  }
  if (guestsCount > roomType.capacity) {
    const error = new Error(`This room type accommodates up to ${roomType.capacity} guests.`);
    error.status = 400;
    throw error;
  }

  const create = async (session) => {
    if (session) {
      // A shared RoomType write makes concurrent bookings conflict and retry inside the transaction.
      await RoomType.updateOne({ _id: roomTypeId }, { $inc: { bookingLockVersion: 1 } }, { session });
    }
    const { totalInventory, bookedCount } = await countAvailability(roomTypeId, start, end, session);
    if (bookedCount >= totalInventory) {
      const error = new Error('No rooms of this type are available for the selected dates.');
      error.status = 409;
      throw error;
    }
    const nights = Math.ceil((end - start) / 86400000);
    const [reservation] = await Reservation.create([{
      bookingCode: `LG1-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      guestId,
      hotelId,
      roomTypeId,
      checkInDate: start,
      checkOutDate: end,
      guestsCount,
      totalEstimatedPrice: nights * roomType.basePricePerNight
    }], session ? { session } : {});
    return reservation;
  };

  const session = await mongoose.startSession();
  try {
    let reservation;
    await session.withTransaction(async () => {
      reservation = await create(session);
    });
    return reservation;
  } catch (error) {
    if (!isTransactionUnsupported(error)) throw error;
    // Standalone MongoDB fallback: availability is rechecked, but only replica sets provide transaction-level race protection.
    return create(null);
  } finally {
    await session.endSession();
  }
}

module.exports = { validateStayDates, countAvailability, createReservation };
