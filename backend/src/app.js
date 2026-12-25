const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errors');
const connectDatabase = require('./config/db');

const app = express();
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());
app.use((req, res, next) => {
  connectDatabase().then(() => next()).catch((error) => {
    error.status = 503;
    next(error);
  });
});
app.get('/api/health', (req, res) => res.json({ success: true, message: 'LG-1 API is running.' }));
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
