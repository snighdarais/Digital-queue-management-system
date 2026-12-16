# Digital Queue Management System for Health Camps

A small health-camp queue application with an HTML/CSS/JavaScript frontend, an Express API, and a SQLite database.

## Project files

- `frontend/index.html` - page structure and the Home, Registration, Queue Status, Hospitals & Clinics, Emergency, Customer Support and Admin views.
- `frontend/style.css` - responsive healthcare-themed styling.
- `frontend/script.js` - registration, queue status, queue controls and support-request logic.
- `backend/app.js` - API routes and static hosting for the frontend.
- `backend/server.js` - server startup and graceful shutdown.
- `backend/database.js` - local SQLite or hosted PostgreSQL connection and schema initialization.
- `backend/auth.js` - Firebase ID-token verification for staff-only API operations.
- `database/database.sql` - database schema.
- `database/postgres.sql` - PostgreSQL schema used for hosted deployments.
- `backend/server.test.js` - automated API integration tests.
- `database/queue_management.db` - local database created and updated when the server runs.

## How to run in VS Code

The [project documentation index](docs/README.md) links to the user guide, project overview, technical design, testing guide, and production-readiness checklist.

1. Install [Node.js](https://nodejs.org/) (version 20.17 or later).
2. Open a terminal in the project folder and install the backend dependencies:

   ```powershell
   npm --prefix backend install
   ```

3. Start the website and API:

   ```powershell
   npm --prefix backend start
   ```

4. Open <http://localhost:5051> in your browser. Keep the terminal open while using the website.

The server initializes the SQLite schema automatically. The frontend is served by the same server as the API; opening `frontend/index.html` directly with a `file://` URL will not connect to the API. On `localhost`, the Admin screen is available for local demonstration without sign-in. This local-only mode is not safe to expose to a network.

If you use VS Code Live Server at `http://127.0.0.1:5500`, the frontend connects to the backend at `http://127.0.0.1:5051`. Start the backend separately with `npm --prefix backend start`.

The server binds to `127.0.0.1` by default. Hosted deployments use Firebase Authentication through a backend sign-in endpoint and an HttpOnly session cookie; staff access requires the Firebase custom claim `admin: true`. No Firebase API key or ID token is sent from browser code. Public token lookup returns queue status without patient names; patient lists, token lists, queue changes, support inbox and emergency-request API access require administrator authorization in production.

Local development uses SQLite. Production is configured to use PostgreSQL through `DATABASE_URL`; Cloud Run should connect to Cloud SQL using a Secret Manager value. The local SQLite database is excluded from Docker builds and Firebase Hosting.

Run the automated API and syntax checks with:

```powershell
npm --prefix backend test
```

## Hosting preparation

- Firebase Hosting serves `frontend/` and routes `/api/**` to the Cloud Run service `queuecare-api` in `asia-south1`; update the service name or region in `firebase.json` if yours differs.
- Configure Cloud Run with `FIREBASE_PROJECT_ID`, `PUBLIC_ORIGIN` (the exact HTTPS Hosting origin), and a Cloud SQL connection. Keep both `DATABASE_URL` and `FIREBASE_WEB_API_KEY` in Secret Manager; do not put real values in the repository or frontend.
- The backend signs staff in with Firebase Authentication, verifies the `admin: true` claim, and sets a Secure, HttpOnly session cookie. The Cloud Run service account uses Application Default Credentials to verify Firebase sessions.
- Create staff accounts in Firebase Authentication and assign the `admin: true` claim using `npm --prefix backend run set-admin-claim -- FIREBASE_AUTH_UID` with authorized Google Application Default Credentials.

These are preparation instructions, not a deployment. A real release still requires project-specific setup, privacy/security review, database migration planning, and explicit approval. Do not use real patient data until those steps are complete.

## How the token system works

- Patients select from the 14 unique hospitals and clinics in the Sullia directory before registering. Repeated directory entries for the same hospital (for example its emergency, pediatric, or orthopaedic listing) share one selectable queue rather than creating duplicate queues.
- Department choices are filtered by the selected facility category. General hospitals include General Medicine, Eye Care, Skin / Dermatology, Dental Care, Pediatrics, Orthopedics, Women's Health, ENT, Cardiology, General Surgery, and Other / Not Listed. Specialty clinics show their relevant department plus Other / Not Listed. Departments are routing labels only; patients should call to confirm a facility actually provides the service.
- Each hospital has an independent token sequence, queue registration limit (default 50), waiting count, and current token. The limit does not renew automatically at midnight; staff can reset the active queue when starting a new camp/session. Token numbers continue after a reset and can repeat between hospitals, so queue lookup requires both the hospital and token number.
- Queue counts and hospital/doctor availability refresh every five seconds while the page is visible. The current date, timestamps, and schedule checks use Asia/Kolkata; dates display as DD-MM-YYYY and times use 12-hour AM/PM.
- The public directory shows staff-maintained schedules and calculates OPEN/CLOSED status. Token registration is blocked for facilities known to be closed. If hours are not configured, registration remains available with a clear warning to confirm the facility is open; staff schedules are needed for reliable status and wait estimates.
- Admin staff can add, edit, and remove doctor profiles, including specialization, availability, working days, hours, and consultation duration. A missing doctor schedule is shown as unavailable rather than replaced with a made-up value.
- Registration assigns the next hospital-specific token in a database transaction and stores its generation time. Retry keys prevent duplicate tokens after a repeated submission. Waiting estimates use active queue positions, doctor schedules, consultation duration, and facility hours; estimates remain unavailable when required schedules are missing and are not a guarantee.
- **Admin** lets staff select a hospital, review queue totals, call the next eligible patient, mark a consultation complete, cancel a waiting token, manage hours/doctors, change that hospital's limit, or reset only that hospital's queue.
- Resetting a queue archives its active tokens and restores its limit to 50. Patient registrations, token history, doctor schedules, and facility hours are preserved; new registrations continue after the last token number used at that facility.
- The previous queue remains available in Admin as **Legacy / unassigned registrations**. Existing patients and tokens are preserved as legacy records by the automatic schema migration; they are not assigned to a facility.
- Facility hours, working days, doctor profiles, consultation duration, and token lifecycle timestamps are persisted in the existing database. Existing facilities remain unconfigured until staff enter verified schedules; no schedules or doctor profiles are seeded with assumed values.
- Support and emergency requests are not removed when any hospital queue is reset.
- Patient, token, queue-limit, support-request, and emergency-request data are stored in SQLite and persist across page refreshes.
- Customer support requests are saved in the database, but this project demo does not send alerts or provide real-time monitoring.
- The Hospitals & Clinics directory shows Sullia facilities, reported hours, contacts, and source links supplied for the project. Listings are not independently verified; call facilities to confirm details.
- The Emergency section tells patients not to wait for a normal token and provides India's 112 number. Patients elsewhere should use their local emergency number.

## Validation

- Patient names accept letters and spaces only. Ages must be whole numbers from 1 to 120. Patient and support phone numbers must contain exactly 10 digits.
- Required fields are checked before submissions are saved.
- The server validates requests too, limits request body size, and returns JSON errors for invalid API requests.

## Test checklist

1. Open **Get Token**, select a hospital, and confirm the department choices update. Register a patient and note the hospital and token number.
2. Register another patient at that hospital and use **Check queue** with that hospital and token; confirm the waiting position.
3. Register a patient at another hospital and confirm the new hospital starts an independent token sequence.
4. Open **Admin**, select a hospital, configure verified facility hours and working days, then add doctor schedules. Confirm the facility status, doctor availability, wait estimate, call-next, completion, cancellation, and limit apply only to that hospital.
5. Select **Legacy / unassigned registrations** in Admin and confirm previous registrations remain accessible without being assigned to a hospital.
6. Refresh the page and confirm hospital queue records persist.
7. Submit a support request and verify the confirmation; confirm a row was added to the `support_requests` table in SQLite.
8. Visit Hospitals & Clinics and Emergency to review the sourced listings and emergency guidance. Check the page at desktop and mobile widths.