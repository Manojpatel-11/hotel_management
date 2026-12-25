# LG-1 Hotel Reservation System

A MERN hotel reservation app with separate `backend/` (Express/Mongoose API) and `frontend/` (React/Vite UI) projects.

## Requirements

- Node.js 20.19 or newer and npm
- MongoDB. Use a replica set (MongoDB Atlas provides one) for transaction-backed reservation concurrency protection.

## Setup

1. In a terminal, install backend packages:

   ```powershell
   cd backend
   npm install
   ```

2. Create `backend/.env` from `backend/.env.example` and set `MONGO_URI` to your MongoDB connection string. Set `JWT_SECRET` to a long, random value. The example URI points to a local MongoDB instance; replace it if needed.

3. Seed the database with sample hotels, room inventory, and demo accounts:

   ```powershell
   npm run seed
   ```

   Demo accounts:

   | Role | Email | Password |
   | --- | --- | --- |
   | Admin | `admin@lg1.com` | `Admin@123` |
   | Front desk | `desk@lg1.com` | `Desk@123` |
   | Guest | `guest@lg1.com` | `Guest@123` |

4. Start the API in a backend terminal:

   ```powershell
   npm run dev
   ```

   The API listens at `http://localhost:5000` by default.

5. In another terminal, install and start the frontend:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

   Open `http://localhost:5173`. To use another API URL, create `frontend/.env` from `frontend/.env.example`.

## Notes

- Reservation creation uses a MongoDB transaction and a shared room-type write to prevent concurrent overbooking. For a standalone local MongoDB server, the API falls back to a rechecked, non-transactional booking and logs that limitation in code; use a replica set for transaction-level protection.
- Stay check-in and check-out use transactions when supported and have a standalone fallback to keep local development usable.
- The seed script is safe to rerun: it adds missing demo properties and rooms and creates or refreshes only the three demo accounts. It does not delete unrelated users or records.
- Front desk users can view today's reservations and active stays across all hotels, check guests in or out, and manage room inventory and bills at any hotel. Guest accounts see only their own reservations, while room availability reflects bookings by all guests. Guest availability, reservation lists, and dashboards refresh automatically every 15 seconds (and when the page regains focus).
- API health check: `GET http://localhost:5000/api/health`.

## Deploy on Vercel

This repository contains two projects, so create two Vercel projects from the same GitHub repository:

1. **Backend API:** Set the Vercel project root directory to `backend`. Vercel detects the Express app in `src/app.js`. Add these environment variables in Vercel (never commit them):
   - `MONGO_URI`: your MongoDB Atlas connection string
   - `JWT_SECRET`: a long, random secret
   - `CLIENT_URL`: the frontend's production URL (comma-separated URLs are supported)
2. Deploy the backend, then verify `https://<backend-domain>/api/health`.
3. **Frontend:** Import the same repository again and set its root directory to `frontend`. Add `VITE_API_URL` with the backend URL ending in `/api`, for example `https://<backend-domain>/api`.
4. Deploy the frontend. `frontend/vercel.json` configures the SPA route fallback so direct links such as `/reservations` continue to work.
5. In MongoDB Atlas, configure network access for the backend's outbound connections. Prefer a supported static egress IP or private networking; avoid broad IP allowlists for production.

The backend reuses its MongoDB connection between serverless invocations. If a deployment reports a database connection error, verify the Atlas network access rules and the `MONGO_URI` value in the backend Vercel project's environment settings.
