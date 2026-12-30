const test = require('node:test');
const assert = require('node:assert/strict');
const { buildBillPdf } = require('../src/utils/billPdf');

test('generates a valid PDF buffer for a guest bill with extra charges', async () => {
  const buffer = await buildBillPdf({
    bill: {
      _id: '65f1234567890abcdef12345',
      roomCharges: 298,
      extraCharges: [
        { label: 'Airport pickup', amount: 45 },
        { label: 'Breakfast', amount: 25 }
      ],
      tax: 44.16,
      totalAmount: 412.16,
      paymentStatus: 'pending',
      issuedAt: new Date('2026-12-30T14:00:00Z')
    },
    stay: {
      actualCheckIn: new Date('2026-12-28T15:00:00Z'),
      actualCheckOut: new Date('2026-12-30T11:00:00Z')
    },
    reservation: {
      bookingCode: 'LG1-TEST1234',
      guestsCount: 2,
      checkInDate: new Date('2026-12-28T00:00:00Z'),
      checkOutDate: new Date('2026-12-30T00:00:00Z')
    },
    hotel: {
      name: 'LG-1 Grand Central',
      address: '120 Park Avenue, New York, NY',
      city: 'New York'
    },
    roomType: {
      name: 'Classic Queen',
      basePricePerNight: 149
    },
    room: {
      roomNumber: '1101',
      floor: 1
    },
    guest: {
      name: 'Demo Guest',
      email: 'guest@lg1.com'
    },
    checkedInBy: { name: 'Demo Guest', role: 'guest' },
    checkedOutBy: { name: 'Demo Guest', role: 'guest' }
  });

  assert.ok(Buffer.isBuffer(buffer));
  assert.ok(buffer.length > 1000, `Expected PDF buffer > 1000 bytes, got ${buffer.length}`);
  assert.equal(buffer.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(buffer.toString('latin1').includes('%%EOF'));
});

test('generates a valid PDF buffer for a paid bill without extra charges', async () => {
  const buffer = await buildBillPdf({
    bill: {
      _id: '65f1234567890abcdef99999',
      roomCharges: 219,
      extraCharges: [],
      tax: 26.28,
      totalAmount: 245.28,
      paymentStatus: 'paid',
      issuedAt: new Date('2026-12-30T10:00:00Z')
    },
    stay: {
      actualCheckIn: new Date('2026-12-30T08:00:00Z'),
      actualCheckOut: new Date('2026-12-30T10:00:00Z')
    },
    reservation: {
      bookingCode: 'LG1-PAID0001',
      guestsCount: 1,
      checkInDate: new Date('2026-12-30T00:00:00Z'),
      checkOutDate: new Date('2026-12-31T00:00:00Z')
    },
    hotel: { name: 'LG-1 Coastline', city: 'San Diego' },
    roomType: { name: 'Deluxe King', basePricePerNight: 219 },
    room: { roomNumber: '2201', floor: 2 },
    guest: { name: 'Jane Doe', email: 'jane@example.com' },
    checkedInBy: { name: 'Front Desk', role: 'front_desk' },
    checkedOutBy: { name: 'Front Desk', role: 'front_desk' }
  });

  assert.equal(buffer.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(buffer.toString('latin1').includes('%%EOF'));
});
