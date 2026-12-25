const { Hotel, RoomType, Room, Reservation } = require('../models');
const { countAvailability, validateStayDates } = require('../services/reservations');

function sendList(res, data) {
  res.json({ success: true, data });
}

function resourceController(Model, options = {}) {
  return {
    list: async (req, res) => {
      let query = Model.find(options.filter ? options.filter(req) : {}).sort({ createdAt: -1 });
      for (const [path, fields] of options.populate || []) query = query.populate(path, fields);
      sendList(res, await query);
    },
    get: async (req, res) => {
      const item = await Model.findById(req.params.id);
      if (!item) return res.status(404).json({ success: false, message: 'Record not found.' });
      sendList(res, item);
    },
    create: async (req, res) => res.status(201).json({ success: true, data: await Model.create(req.body) }),
    update: async (req, res) => {
      const item = await Model.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true });
      if (!item) return res.status(404).json({ success: false, message: 'Record not found.' });
      sendList(res, item);
    },
    remove: async (req, res) => {
      const item = await Model.findByIdAndDelete(req.params.id);
      if (!item) return res.status(404).json({ success: false, message: 'Record not found.' });
      res.json({ success: true, message: 'Record deleted.' });
    }
  };
}

const hotels = resourceController(Hotel);
const roomTypes = resourceController(RoomType, {
  filter: (req) => req.query.hotelId ? { hotelId: req.query.hotelId } : {},
  populate: [['hotelId', 'name city']]
});
const rooms = resourceController(Room, { filter: (req) => {
  const filter = {};
  if (req.query.hotelId) filter.hotelId = req.query.hotelId;
  if (req.query.roomTypeId) filter.roomTypeId = req.query.roomTypeId;
  if (req.query.status) filter.status = req.query.status;
  return filter;
}, populate: [['hotelId', 'name'], ['roomTypeId', 'name']] });

async function availability(req, res) {
  const { hotelId, checkIn, checkOut } = req.query;
  const { start, end } = validateStayDates(checkIn, checkOut);
  const types = await RoomType.find(hotelId ? { hotelId } : {}).populate('hotelId', 'name city');
  const data = await Promise.all(types.map(async (type) => ({
    ...type.toObject(),
    ...(await countAvailability(type._id, start, end)),
    nights: Math.ceil((end - start) / 86400000)
  })));
  sendList(res, data);
}

async function updateRoomStatus(req, res) {
  const room = await Room.findByIdAndUpdate(req.params.id, { status: req.body.status }, { returnDocument: 'after', runValidators: true });
  if (!room) return res.status(404).json({ success: false, message: 'Room not found.' });
  sendList(res, room);
}

async function listReservations(req, res) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const filter = {};
  if (req.query.today === 'true') {
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    filter.checkInDate = { $gte: today, $lt: tomorrow };
  }
  const reservations = await Reservation.find(filter)
    .populate('guestId', 'name email')
    .populate('hotelId', 'name city')
    .populate('roomTypeId', 'name capacity basePricePerNight')
    .sort({ checkInDate: 1 });
  sendList(res, reservations);
}

module.exports = { hotels, roomTypes, rooms, availability, updateRoomStatus, listReservations };
