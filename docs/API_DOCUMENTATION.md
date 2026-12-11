# API documentation

The browser uses relative `/api/...` paths. Firebase Hosting must rewrite `/api/**` to the Cloud Run service named in `firebase.json`.

## Authentication

When `NODE_ENV=production` or `DATABASE_URL` is set, `POST /api/auth/login` accepts an email and password over HTTPS. The backend contacts Firebase Authentication, verifies that the account has the `admin: true` custom claim, and sets an eight-hour Secure, HttpOnly, SameSite=Strict session cookie. Browser code does not receive an ID token or Firebase API key.

The browser must send state-changing requests from the exact `PUBLIC_ORIGIN`; requests with a missing or different `Origin` are rejected. `GET /api/auth/session` validates the cookie and returns the signed-in administrator. `POST /api/auth/logout` clears the cookie. Invalid or revoked sessions cannot access protected routes.

Local SQLite mode on localhost is intentionally unauthenticated for demonstration only. Never expose it to a network.

## Public routes

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/test` | Backend health response. |
| `GET` | `/api/queue/hospitals` | Available queues and allowed departments. |
| `GET` | `/api/auth/mode` | Indicates whether hosted authentication is required. |
| `POST` | `/api/auth/login` | Exchange Firebase email/password sign-in for an administrator session cookie in hosted mode. |
| `GET` | `/api/auth/session` | Verify the current administrator session. |
| `POST` | `/api/auth/logout` | Clear the administrator session cookie. |
| `POST` | `/api/registrations` | Validate visitor details and create a patient/token. |
| `GET` | `/api/queue?hospitalKey=KEY` | Queue counts, current token, and limit; no patient list. |
| `GET` | `/api/tokens/T-001?hospitalKey=KEY` | Token status and number of waiting people ahead; no patient name or contact details. |
| `POST` | `/api/support` | Validate and store a support request. This does not send notifications. |
| `GET` | `/api/hospitals` | Directory records currently stored in the database. |

## Administrator routes

All routes below require a verified administrator session with the `admin: true` claim in hosted/production mode:

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/patients` | List patient records. |
| `GET` | `/api/tokens?hospitalKey=KEY` | List queue tokens and associated patient details. |
| `PUT` | `/api/queue/limit` | Set a queue's maximum registration count. |
| `PUT` | `/api/tokens/:id/status` | Mark a token `Waiting` or `Served`. |
| `DELETE` | `/api/queue?hospitalKey=KEY` | Permanently clear one queue and reset its limit. |
| `GET` | `/api/support` | Retrieve the latest support requests for staff review. |
| `POST` | `/api/emergency` | Legacy staff-only data endpoint. It is not connected to the public Emergency page and cannot dispatch help. |

## Validation and errors

Request JSON is limited to 16 KB. Invalid JSON, invalid input, unknown queues, missing tokens, and queue-capacity errors return JSON with `success: false` and an appropriate HTTP status. Registration validates names, ages, phone numbers, departments, and queue limits on the server as well as in the browser.
