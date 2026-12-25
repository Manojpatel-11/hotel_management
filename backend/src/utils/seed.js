require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { User, Hotel, RoomType, Room } = require('../models');

async function seed() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required. Add it to backend/.env.');
  await mongoose.connect(process.env.MONGO_URI);

  const hotelData = [
    { name: 'LG-1 Grand Central', city: 'New York', address: '120 Park Avenue, New York, NY', description: 'A contemporary city retreat close to the heart of Manhattan.', amenities: ['Wi-Fi', 'Restaurant', 'Fitness center', '24-hour reception'] },
    { name: 'LG-1 Coastline', city: 'San Diego', address: '88 Harbor Drive, San Diego, CA', description: 'Relaxed coastal hospitality with easy access to the waterfront.', amenities: ['Wi-Fi', 'Pool', 'Restaurant', 'Parking'] }
  ];
  const hotels = await Promise.all(hotelData.map((hotel) => Hotel.findOneAndUpdate(
    { name: hotel.name, city: hotel.city },
    { $setOnInsert: hotel },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true }
  )));
  const users = [
    { name: 'LG-1 Admin', email: 'admin@lg1.com', password: 'Admin@123', role: 'admin' },
    { name: 'Front Desk', email: 'desk@lg1.com', password: 'Desk@123', role: 'front_desk', assignedHotel: hotels[0]._id },
    { name: 'Demo Guest', email: 'guest@lg1.com', password: 'Guest@123', role: 'guest' }
  ];
  for (const user of users) {
    const passwordHash = await bcrypt.hash(user.password, 12);
    await User.findOneAndUpdate(
      { email: user.email },
      { $set: { name: user.name, passwordHash, role: user.role, assignedHotel: user.assignedHotel || null } },
      { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true }
    );
  }
  const typeData = [
    [
      { name: 'Classic Queen', capacity: 2, basePricePerNight: 149, amenities: ['Queen bed', 'Wi-Fi', 'Work desk'] },
      { name: 'Deluxe King', capacity: 2, basePricePerNight: 219, amenities: ['King bed', 'City view', 'Mini fridge'] },
      { name: 'Family Suite', capacity: 4, basePricePerNight: 299, amenities: ['King bed', 'Sofa bed', 'Living area'] }
    ],
    [
      { name: 'Coastal Queen', capacity: 2, basePricePerNight: 169, amenities: ['Queen bed', 'Wi-Fi', 'Balcony'] },
      { name: 'Ocean King', capacity: 2, basePricePerNight: 249, amenities: ['King bed', 'Ocean view', 'Balcony'] },
      { name: 'Beach Family Suite', capacity: 4, basePricePerNight: 329, amenities: ['King bed', 'Sofa bed', 'Ocean view'] }
    ]
  ];
  for (let hotelIndex = 0; hotelIndex < hotels.length; hotelIndex += 1) {
    for (let typeIndex = 0; typeIndex < typeData[hotelIndex].length; typeIndex += 1) {
      const type = typeData[hotelIndex][typeIndex];
      const roomType = await RoomType.findOneAndUpdate(
        { hotelId: hotels[hotelIndex]._id, name: type.name },
        { $setOnInsert: { ...type, hotelId: hotels[hotelIndex]._id } },
        { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true }
      );
      const roomCount = typeIndex === 0 ? 5 : 4;
      for (let index = 0; index < roomCount; index += 1) {
        const roomNumber = `${hotelIndex + 1}${typeIndex + 1}${String(index + 1).padStart(2, '0')}`;
        await Room.findOneAndUpdate(
          { hotelId: hotels[hotelIndex]._id, roomNumber },
          { $setOnInsert: { hotelId: hotels[hotelIndex]._id, roomTypeId: roomType._id, roomNumber, floor: typeIndex + 1, status: 'available' } },
          { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true }
        );
      }
    }
  }
  console.log('Seed complete. Demo users added or updated; existing property and user records were preserved.');
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error('Seed failed:', error);
  await mongoose.disconnect();
  process.exitCode = 1;
});
