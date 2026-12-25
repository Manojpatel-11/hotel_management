function assertHotelAccess(req, hotelId) {
  const assignedHotel = req.user.assignedHotel?._id || req.user.assignedHotel;
  const requestedHotel = hotelId?._id || hotelId;
  if (req.user.role === 'front_desk' && assignedHotel && String(assignedHotel) !== String(requestedHotel)) {
    const error = new Error('This record belongs to another hotel.');
    error.status = 403;
    throw error;
  }
}

module.exports = { assertHotelAccess };
