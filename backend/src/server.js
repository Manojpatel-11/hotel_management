require('dotenv').config();
const app = require('./app');
const connectDatabase = require('./config/db');

const port = process.env.PORT || 5000;
if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required. Add it to backend/.env.');

connectDatabase()
  .then(() => app.listen(port, () => console.log(`LG-1 API listening on http://localhost:${port}`)))
  .catch((error) => {
    console.error('Could not start API:', error.message);
    process.exitCode = 1;
  });
