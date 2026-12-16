# Technical Design

## Architecture

The project is a small, single-process web application:

1. `frontend/` contains the HTML, CSS, and browser JavaScript.
2. `backend/app.js` defines the Express API and serves the frontend static files.
3. `backend/server.js` waits for database initialization, starts the HTTP server, and closes the database on shutdown.
4. `backend/database.js` selects local SQLite or hosted PostgreSQL, applies the matching schema, and initializes queue settings.
5. `backend/auth.js` exchanges staff credentials with Firebase Authentication, issues an HttpOnly session cookie, and requires the `admin: true` custom claim for protected operations.
6. `database/database.sql` and `database/postgres.sql` define the SQLite and PostgreSQL schemas.

The frontend and API share the same local origin when started using the documented command. When VS Code Live Server is used at port 5500, browser requests go to the local API at port 5051; development CORS is restricted to that loopback origin.

## Runtime configuration

- Node.js 20.17 or later is documented as the supported runtime; the Dockerfile uses Node 22.
- Default address: `http://127.0.0.1:5051`.
- `HOST` changes the bind host; `PORT` changes the listening port.
- `QUEUE_DB_PATH` changes the SQLite database file path. If omitted, the file is `database/queue_management.db`.
- `DATABASE_URL` selects PostgreSQL. Hosted mode requires `DATABASE_URL`, `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, and `PUBLIC_ORIGIN`; inject database and Firebase API key values from Secret Manager.
- Firebase Admin uses Application Default Credentials. On Cloud Run, grant the runtime service account only the permissions it needs; locally, use Google Application Default Credentials without committing a key file.
- `PGSSLMODE=require` enables PostgreSQL TLS where the connection method requires it. Cloud SQL connector/socket configuration should follow the selected deployment setup.
- The database schema is initialized when the server starts.

SQLite local development is unauthenticated and must remain local. Hosted mode enforces Firebase session-cookie authentication for admin APIs, checks request origins for state-changing requests, and fails to start without production database, Firebase, and Hosting-origin settings.

## Data model

| Table | Purpose |
| --- | --- |
| `patients` | Registration details and facility assignment. |
| `tokens` | Token number, patient reference, department, facility assignment, status, and creation time. |
| `hospital_queue_settings` | Per-facility registration limit. |
| `queue_settings` | Older single-queue limit retained for legacy compatibility. |
| `hospitals` | Hospital and clinic directory records. |
| `support_requests` | Submitted customer support requests. |
| `emergency_requests` | Submitted emergency-form requests; this table does not dispatch or monitor emergencies. |

`hospital_key` identifies the queue for patient and token records. Older records with no facility key are treated as `legacy`. Queue token uniqueness is enforced per facility by a database index. Facility keys and their allowed department lists are configured in the backend application.

## API route map

All API routes are under `/api`. Queue routes without a `hospitalKey` use the legacy/unassigned queue.

| Method and route | Purpose |
| --- | --- |
| `GET /api/test` | Basic API health response. |
| `GET /api/queue/hospitals` | Return configured queue facilities and their allowed departments. |
| `POST /api/registrations` | Validate a patient registration and create a patient and token. |
| `GET /api/patients` | Return patient records. Admin claim required. |
| `GET /api/queue?hospitalKey=...` | Return one queue's counters and registration limit. |
| `PUT /api/queue/limit` | Change one queue's registration limit. Admin claim required. |
| `GET /api/tokens?hospitalKey=...` | List tokens and patient details for one queue. Admin claim required. |
| `GET /api/tokens/:tokenNumber?hospitalKey=...` | Public token status lookup; does not return the patient's name or contact details. |
| `PUT /api/tokens/:id/status` | Set a token status to `Waiting` or `Served`. Admin claim required. |
| `DELETE /api/queue?hospitalKey=...` | Archive active tokens for one queue and reset its limit while preserving patient/token history and schedules. Admin claim required. |
| `POST /api/support` | Validate and save a support request. |
| `GET /api/support` | Return the latest support requests to authorized administrators. |
| `POST /api/emergency` | Admin-only data endpoint; it does not dispatch help and is not used by the public Emergency page. |
| `GET /api/hospitals` | Return directory records stored in the database. |

The API uses Firebase-verified HttpOnly session cookies for protected operations when `NODE_ENV=production` or `DATABASE_URL` is set. Local SQLite mode is intentionally unauthenticated. Browser code does not contain Firebase client configuration; `FIREBASE_WEB_API_KEY` is only used by the backend and must be provided through Secret Manager.

## Migration behavior

At startup the database module adds missing `hospital_key` columns, carries forward the legacy queue limit where possible, creates default settings for configured facilities, and adds a per-facility token uniqueness index. Existing SQLite records remain in SQLite; switching to PostgreSQL does not automatically migrate their data. Plan and verify a separate export/import before a real cutover.

The migration behavior is covered by an automated test. Always make an independent backup before experimenting with a database file containing data you care about.
