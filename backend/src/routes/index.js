const express = require('express');
const { body, param, query } = require('express-validator');
const { requireAuth, allowRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const auth = require('../controllers/auth');
const resources = require('../controllers/resources');
const reservations = require('../controllers/reservations');
const stays = require('../controllers/stays');
const bills = require('../controllers/bills');
const notifications = require('../controllers/notifications');

const router = express.Router();
const id = (field = 'id') => param(field).isMongoId().withMessage(`${field} must be a valid ID.`);
const text = (field) => body(field).trim().notEmpty().withMessage(`${field} is required.`);

router.post('/auth/register', [text('name'), body('email').isEmail().normalizeEmail(), body('password').isLength({ min: 8 }), validate], asyncHandler(auth.register));
router.post('/auth/login', [body('email').isEmail().normalizeEmail(), body('password').notEmpty(), validate], asyncHandler(auth.login));
router.get('/auth/me', requireAuth, asyncHandler(auth.me));

router.get('/hotels', asyncHandler(resources.hotels.list));
router.get('/hotels/:id', [id(), validate], asyncHandler(resources.hotels.get));
router.post('/hotels', requireAuth, allowRoles('admin'), [text('name'), text('city'), text('address'), validate], asyncHandler(resources.hotels.create));
router.put('/hotels/:id', requireAuth, allowRoles('admin'), [id(), validate], asyncHandler(resources.hotels.update));
router.delete('/hotels/:id', requireAuth, allowRoles('admin'), [id(), validate], asyncHandler(resources.hotels.remove));

router.get('/room-types', asyncHandler(resources.roomTypes.list));
router.get('/room-types/availability', [
  query('checkIn').isISO8601(), query('checkOut').isISO8601(), validate
], asyncHandler(resources.availability));
router.get('/room-types/:id', [id(), validate], asyncHandler(resources.roomTypes.get));
router.post('/room-types', requireAuth, allowRoles('admin'), [text('hotelId'), text('name'), body('capacity').isInt({ min: 1 }), body('basePricePerNight').isFloat({ min: 0 }), validate], asyncHandler(resources.roomTypes.create));
router.put('/room-types/:id', requireAuth, allowRoles('admin'), [id(), validate], asyncHandler(resources.roomTypes.update));
router.delete('/room-types/:id', requireAuth, allowRoles('admin'), [id(), validate], asyncHandler(resources.roomTypes.remove));

router.get('/rooms', requireAuth, allowRoles('admin', 'front_desk'), asyncHandler(resources.rooms.list));
router.get('/rooms/:id', requireAuth, allowRoles('admin', 'front_desk'), [id(), validate], asyncHandler(resources.rooms.get));
router.post('/rooms', requireAuth, allowRoles('admin'), [text('hotelId'), text('roomTypeId'), text('roomNumber'), body('floor').isInt(), validate], asyncHandler(resources.rooms.create));
router.put('/rooms/:id', requireAuth, allowRoles('admin'), [id(), validate], asyncHandler(resources.rooms.update));
router.patch('/rooms/:id/status', requireAuth, allowRoles('admin', 'front_desk'), [id(), body('status').isIn(['available', 'occupied', 'maintenance']), validate], asyncHandler(resources.updateRoomStatus));
router.delete('/rooms/:id', requireAuth, allowRoles('admin'), [id(), validate], asyncHandler(resources.rooms.remove));

router.post('/reservations', requireAuth, allowRoles('guest'), [
  body('hotelId').isMongoId(), body('roomTypeId').isMongoId(), body('checkInDate').isISO8601(),
  body('checkOutDate').isISO8601(), body('guestsCount').isInt({ min: 1 }), validate
], asyncHandler(reservations.create));
router.get('/reservations/mine', requireAuth, allowRoles('guest'), asyncHandler(reservations.mine));
router.get('/reservations/:id/stay', requireAuth, [id(), validate], asyncHandler(reservations.stayForReservation));
router.get('/reservations', requireAuth, allowRoles('admin', 'front_desk'), asyncHandler(resources.listReservations));
router.patch('/reservations/:id/cancel', requireAuth, [id(), validate], asyncHandler(reservations.cancel));

router.post('/stays/check-in', requireAuth, allowRoles('admin', 'front_desk'), [
  body('reservationId').isMongoId(),
  body('roomId').isMongoId(),
  validate
], asyncHandler(stays.checkIn));
router.post('/stays/:stayId/check-out', requireAuth, allowRoles('admin', 'front_desk'), [id('stayId'), validate], asyncHandler(stays.checkOut));
router.get('/stays', requireAuth, allowRoles('admin', 'front_desk'), asyncHandler(stays.list));
router.get('/stays/active', requireAuth, allowRoles('admin', 'front_desk'), asyncHandler(stays.active));

router.get('/notifications/mine', requireAuth, asyncHandler(notifications.mine));
router.patch('/notifications/read-all', requireAuth, asyncHandler(notifications.markAllRead));
router.patch('/notifications/:id/read', requireAuth, [id(), validate], asyncHandler(notifications.markRead));

router.get('/bills/:stayId/pdf', requireAuth, [id('stayId'), validate], asyncHandler(bills.downloadPdf));
router.get('/bills/:stayId', requireAuth, [id('stayId'), validate], asyncHandler(bills.getByStay));
router.post('/bills/:stayId/extra-charges', requireAuth, allowRoles('admin', 'front_desk'), [id('stayId'), text('label'), body('amount').isFloat({ min: 0 }), validate], asyncHandler(bills.addExtraCharge));
router.patch('/bills/:stayId/paid', requireAuth, allowRoles('admin', 'front_desk'), [id('stayId'), validate], asyncHandler(bills.markPaid));

module.exports = router;
