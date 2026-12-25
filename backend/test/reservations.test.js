const test = require('node:test');
const assert = require('node:assert/strict');
const { validateStayDates } = require('../src/services/reservations');

test('rejects check-out on or before check-in', () => {
  const future = new Date(Date.now() + 2 * 86400000).toISOString();
  assert.throws(() => validateStayDates(future, future), { status: 400 });
  assert.throws(() => validateStayDates(future, new Date(Date.now() + 86400000).toISOString()), { status: 400 });
});

test('rejects a check-in date in the past', () => {
  const yesterday = new Date(Date.now() - 86400000).toISOString();
  const tomorrow = new Date(Date.now() + 86400000).toISOString();
  assert.throws(() => validateStayDates(yesterday, tomorrow), { status: 400 });
});

test('accepts a future date range', () => {
  const checkIn = new Date(Date.now() + 2 * 86400000);
  const checkOut = new Date(checkIn.getTime() + 86400000);
  const result = validateStayDates(checkIn, checkOut);
  assert.equal(result.start.getTime(), checkIn.getTime());
  assert.equal(result.end.getTime(), checkOut.getTime());
});
