# LG-1 Hotel Reservation System

A full-stack MERN hotel reservation and operations system with separate `backend/` (Express + Mongoose REST API) and `frontend/` (React + Vite + Tailwind CSS UI) projects. Designed for three roles—**Admin**, **Front Desk**, and **Guest (Customer)**—it supports room availability search, concurrency-safe bookings, staff-managed check-in and check-out, real-time persisted guest notifications, automatic billing, and downloadable PDF invoices.

---

## Project Overview

### Key Features
- **Role-Based Access Control (RBAC):** JWT-authenticated access for `admin`, `front_desk`, and `guest` roles with password hashing via `bcryptjs`.
- **Property & Room Management:** Admins manage hotels, room types (capacity, pricing, amenities), and physical rooms; Front Desk can update room statuses (`available`, `occupied`, `maintenance`).
- **Concurrency-Safe Reservations:** Date overlap checks and MongoDB transactions (with a shared `bookingLockVersion` write) prevent double bookings. Standalone local MongoDB falls back to a rechecked non-transactional flow.
- **Front Desk Check-In & Check-Out:** Only **Front Desk** and **Admin** can check guests in (assigning an available physical room) and check guests out (releasing the room). Includes an **All / Today** reservations toggle, **Active check-ins**, and **Check-out history & bills**.
- **Customer Notifications:** Whenever Front Desk checks a customer in or out, a persistent notification is saved in MongoDB and surfaced in the customer's header notification bell and **My reservations** page via live polling.
- **Automated Billing:** Checking out a stay automatically generates/upserts an itemized bill (room charges, optional extra charges, 12% tax, total amount, payment status) visible immediately in both **Front Desk** and the customer's **My reservations**.
- **PDF Invoice Download:** Server-side PDF invoices generated with `pdfkit` (`GET /api/bills/:stayId/pdf`) with ownership authorization so customers can download their own bills and staff can download any bill.

### Tech Stack
| Layer | Technologies |
| --- | --- |
| **Backend** | Node.js (>= 20.19), Express 4, Mongoose 9, MongoDB / Atlas, JWT, `bcryptjs`, `express-validator`, `pdfkit`, `cors`, `dotenv` |
| **Frontend** | React 18, Vite 6, React Router 7, Tailwind CSS 4, Axios, `lucide-react` |
| **Testing** | Node.js built-in test runner (`node --test`) |
| **Deployment** | Vercel (separate projects for `backend` and `frontend`) |

---

## Project Structure

```text
hotel management system/
├── backend/
│   ├── src/
│   │   ├── config/db.js               # Reusable MongoDB connection
│   │   ├── controllers/
│   │   │   ├── auth.js                # Register, login, current user
│   │   │   ├── bills.js               # Bill retrieval, extra charges, mark paid, PDF download
│   │   │   ├── notifications.js       # Guest notifications list & mark read
│   │   │   ├── reservations.js        # Create, mine (enriched), stay lookup, cancel
│   │   │   ├── resources.js           # CRUD factory for hotels, room types, rooms, availability
│   │   │   └── stays.js               # Staff check-in, check-out, active & full stay history
│   │   ├── middleware/
│   │   │   ├── auth.js                # JWT verification & role guards
│   │   │   ├── errors.js              # 404 & centralized error handler
│   │   │   └── validate.js            # express-validator response formatter
│   │   ├── models/index.js            # Mongoose schemas & models
│   │   ├── routes/index.js            # All REST API routes & validators
│   │   ├── services/reservations.js   # Date validation, availability & transactional booking
│   │   ├── utils/
│   │   │   ├── access.js              # Hotel access helper
│   │   │   ├── asyncHandler.js        # Async route error wrapper
│   │   │   ├── billPdf.js             # PDFKit invoice generator
│   │   │   └── seed.js                # Idempotent demo data seeder
│   │   ├── app.js                     # Express app setup
│   │   └── server.js                  # Local server entrypoint
│   ├── test/
│   │   ├── billPdf.test.js            # PDF generation tests
│   │   └── reservations.test.js       # Stay date validation tests
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api.js                     # Axios instance, auth interceptor & error helpers
│   │   ├── App.jsx                    # Routes, role dashboards, notifications & bill UI
│   │   ├── index.css                  # Tailwind theme & utility classes
│   │   └── main.jsx                   # React entrypoint
│   ├── vercel.json                    # SPA fallback routing for Vercel
│   └── package.json
└── README.md
```

---

## Database Models

| Model | Purpose |
| --- | --- |
| `User` | Accounts with `name`, unique lowercase `email`, `passwordHash`, `role` (`admin` / `front_desk` / `guest`), optional `assignedHotel` |
| `Hotel` | Property details (`name`, `city`, `address`, `description`, `amenities`) |
| `RoomType` | Room category per hotel (`capacity`, `basePricePerNight`, `amenities`, `bookingLockVersion`) |
| `Room` | Physical rooms with unique `(hotelId, roomNumber)` index, `floor`, and `status` |
| `Reservation` | Bookings with unique `bookingCode`, guest/hotel/room type refs, dates, `guestsCount`, `totalEstimatedPrice`, and `status` |
| `Stay` | Check-in/check-out records linking reservation, assigned physical room, timestamps, `checkedInBy`, and `checkedOutBy` |
| `Bill` | Auto-generated invoices (`roomCharges`, `extraCharges`, `tax`, `totalAmount`, `paymentStatus`, `issuedAt`) |
| `Notification` | Persisted guest alerts (`checked_in`, `checked_out`) created automatically by Front Desk actions |

---

## API Endpoints Summary

| Area | Method & Endpoint | Access | Description |
| --- | --- | --- | --- |
| **Health** | `GET /api/health` | Public | API health check |
| **Auth** | `POST /api/auth/register` | Public | Register a new guest account |
| | `POST /api/auth/login` | Public | Sign in and receive JWT |
| | `GET /api/auth/me` | Authenticated | Fetch current user profile |
| **Hotels** | `GET /api/hotels`, `GET /api/hotels/:id` | Public | Browse hotels |
| | `POST / PUT / DELETE /api/hotels` | `admin` | Manage hotels |
| **Room Types** | `GET /api/room-types`, `GET /api/room-types/:id` | Public | Browse room categories |
| | `GET /api/room-types/availability` | Public | Check date-range availability |
| | `POST / PUT / DELETE /api/room-types` | `admin` | Manage room types |
| **Rooms** | `GET /api/rooms`, `GET /api/rooms/:id` | `admin`, `front_desk` | List/view physical rooms |
| | `PATCH /api/rooms/:id/status` | `admin`, `front_desk` | Update room status |
| | `POST / PUT / DELETE /api/rooms` | `admin` | Manage physical room inventory |
| **Reservations** | `POST /api/reservations` | `guest` | Create a room reservation |
| | `GET /api/reservations/mine` | `guest` | List own reservations with stay & bill details |
| | `GET /api/reservations/:id/stay` | Authenticated | View stay for a reservation (guest: own only) |
| | `GET /api/reservations` | `admin`, `front_desk` | List all reservations (supports `?today=true`) |
| | `PATCH /api/reservations/:id/cancel` | Authenticated | Cancel a confirmed reservation (guest: own only) |
| **Stays** | `POST /api/stays/check-in` | `admin`, `front_desk` | Assign room, check guest in & notify customer |
| | `POST /api/stays/:stayId/check-out` | `admin`, `front_desk` | Check guest out, generate bill & notify customer |
| | `GET /api/stays`, `GET /api/stays/active` | `admin`, `front_desk` | View all stays (with bills) or active stays |
| **Bills** | `GET /api/bills/:stayId` | Authenticated | Fetch bill JSON (guest: own only) |
| | `GET /api/bills/:stayId/pdf` | Authenticated | Download PDF invoice (guest: own only) |
| | `POST /api/bills/:stayId/extra-charges` | `admin`, `front_desk` | Add extra charge & recalculate tax/total |
| | `PATCH /api/bills/:stayId/paid` | `admin`, `front_desk` | Mark bill as paid |
| **Notifications** | `GET /api/notifications/mine` | Authenticated | List current user's notifications |
| | `PATCH /api/notifications/:id/read` | Authenticated | Mark one notification as read |
| | `PATCH /api/notifications/read-all` | Authenticated | Mark all notifications as read |

---

## Team Contributions

| Member | Name | Module & Responsibility |
| --- | --- | --- |
| **Member 1** | **R. Praisy** | Authentication, Role-Based Access Control & Server Setup |
| **Member 2** | **N. Sri Vardhan** | Hotel, Room Type & Room Inventory Management |
| **Member 3** | **R. Joel** | Reservation Engine, Availability & Concurrency Control |
| **Member 4** | **P. Mahitha** | Front Desk Check-In & Check-Out Workflow |
| **Member 5** | **M. Manoj** | Automated Billing & Server-Side PDF Invoice Generation |
| **Member 6** | **S. Pardhu** | Guest Notifications, Request Validation, Error Handling & Integration |

### Detailed Breakdown

1. **R. Praisy (Member 1) — Authentication, RBAC & Core Setup**
   - Set up Express app, CORS, `/api/health`, and reusable MongoDB connection (`config/db.js`, `app.js`, `server.js`).
   - Built `User` schema, `bcryptjs` password hashing, JWT auth endpoints (`/api/auth/*`), `requireAuth` / `allowRoles` middleware, hotel access guard (`utils/access.js`), and idempotent demo seeder (`utils/seed.js`).
   - Integrated frontend Login/Register views (`AuthPage`), session state (`useSession`), and Axios Bearer token interceptor (`api.js`).

2. **N. Sri Vardhan (Member 2) — Hotel, Room Type & Room Inventory Management**
   - Designed `Hotel`, `RoomType`, and `Room` schemas (with unique `{ hotelId, roomNumber }` index).
   - Implemented the reusable CRUD controller factory (`controllers/resources.js`) for hotels, room types, and physical rooms, plus room status updates (`PATCH /api/rooms/:id/status`).
   - Integrated Admin Overview, Property Manager (`AdminManage`), and Front Desk Room Inventory (`Inventory`).

3. **R. Joel (Member 3) — Reservation Engine, Availability & Concurrency Control**
   - Designed the `Reservation` schema with unique `bookingCode` generation.
   - Implemented date validation (`validateStayDates`), overlapping-date availability counting (`countAvailability`), and transaction-backed reservation creation using a shared `bookingLockVersion` write with standalone MongoDB fallback (`services/reservations.js`).
   - Built `/api/room-types/availability` and `/api/reservations/*` (including enriched `mine` with batch-loaded stay/bill data) and unit tests in `backend/test/reservations.test.js`.

4. **P. Mahitha (Member 4) — Front Desk Check-In & Check-Out Workflow**
   - Designed the `Stay` schema linking reservations, physical rooms, timestamps, and staff actors.
   - Implemented staff-only `POST /api/stays/check-in` and `POST /api/stays/:stayId/check-out` with atomic room status updates (`available → occupied → available`) and transaction/standalone fallback (`controllers/stays.js`).
   - Built `GET /api/stays` (full active + completed stay history with attached bills) and `GET /api/stays/active`, plus the Front Desk UI (**All / Today** toggle, **Active check-ins**, **Check-out history**, `WorkflowModal`).

5. **M. Manoj (Member 5) — Automated Billing & PDF Invoice Generation**
   - Designed the `Bill` schema covering room charges, itemized extra charges, 12% tax, total amount, and payment status.
   - Implemented automatic bill generation/upsert on checkout plus `GET /api/bills/:stayId`, `POST /api/bills/:stayId/extra-charges`, and `PATCH /api/bills/:stayId/paid` (`controllers/bills.js`).
   - Built server-side PDF invoice generation using `pdfkit` (`utils/billPdf.js`), exposed `GET /api/bills/:stayId/pdf` with guest ownership verification, wrote unit tests (`backend/test/billPdf.test.js`), and integrated `BillSummary` & **Download PDF** across Customer and Front Desk views.

6. **S. Pardhu (Member 6) — Guest Notifications, Validation, Error Handling & Integration**
   - Designed the `Notification` schema and implemented `/api/notifications/mine`, `/api/notifications/:id/read`, and `/api/notifications/read-all` (`controllers/notifications.js`).
   - Wired automatic customer notifications on Front Desk check-in and check-out (including generated bill total).
   - Configured centralized routing (`routes/index.js`), `express-validator` validation (`middleware/validate.js`), `asyncHandler`, global error handling (`middleware/errors.js`), live polling (`useAutoRefresh`), `NotificationsBell`, Vercel deployment config, and documentation.

---

## Requirements

- Node.js `20.19` or newer and npm
- MongoDB (use a replica set such as MongoDB Atlas for transaction-backed reservation and stay concurrency protection)

---

## Local Setup

1. **Install backend packages:**

   ```powershell
   cd backend
   npm install
   ```

2. **Configure environment variables:**
   Create `backend/.env` from `backend/.env.example` and set:
   - `MONGO_URI` — your MongoDB connection string
   - `JWT_SECRET` — a long, random secret string

3. **Seed demo data (safe to rerun):**

   ```powershell
   npm run seed
   ```

   Demo accounts:

   | Role | Email | Password |
   | --- | --- | --- |
   | **Admin** | `admin@lg1.com` | `Admin@123` |
   | **Front Desk** | `desk@lg1.com` | `Desk@123` |
   | **Guest** | `guest@lg1.com` | `Guest@123` |

4. **Start the backend API:**

   ```powershell
   npm run dev
   ```

   Listens at `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`).

5. **Install and start the frontend (in a new terminal):**

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

   Open `http://localhost:5173`. To point at a different API URL, create `frontend/.env` from `frontend/.env.example`.

---

## Running Tests & Build

```powershell
# Backend unit tests (date validation & PDF generation)
npm --prefix backend test

# Frontend production build
npm --prefix frontend run build
```

---

## Notes

- Reservation creation, check-in, and check-out use MongoDB transactions when running on a replica set (e.g., MongoDB Atlas) and fall back cleanly to standalone mode for local non-replica-set development.
- The seed script is idempotent: it adds missing demo hotels/rooms and refreshes only the three demo accounts without deleting unrelated records.
- Front Desk and Customer **My reservations** / notification views refresh automatically every 5 seconds (other views every 15 seconds) and whenever the browser tab regains focus.

---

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
