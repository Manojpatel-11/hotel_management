const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User } = require('../models');

function tokenFor(user) {
  return jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

async function register(req, res) {
  const { name, email, password } = req.body;
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, passwordHash, role: 'guest' });
  res.status(201).json({ success: true, data: { token: tokenFor(user), user: { id: user._id, name: user.name, email: user.email, role: user.role } } });
}

async function login(req, res) {
  const user = await User.findOne({ email: req.body.email.toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    return res.status(401).json({ success: false, message: 'Email or password is incorrect.' });
  }
  res.json({ success: true, data: { token: tokenFor(user), user: { id: user._id, name: user.name, email: user.email, role: user.role, assignedHotel: user.assignedHotel } } });
}

async function me(req, res) {
  res.json({ success: true, data: { user: { id: req.user._id, name: req.user.name, email: req.user.email, role: req.user.role, assignedHotel: req.user.assignedHotel } } });
}

module.exports = { register, login, me };
