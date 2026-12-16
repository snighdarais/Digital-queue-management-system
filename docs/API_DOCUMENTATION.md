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
| `GET` | `/api/queue/hospitals` | Facility hours, working days, calculated OPEN/CLOSED status, next opening, allowed departments, and doctor schedules/availability. |
| `GET` | `/api/auth/mode` | Indicates whether hosted authentication is required. |
| `POST` | `/api/auth/login` | Exchange Firebase email/password sign-in for an administrator session cookie in hosted mode. |
| `GET` | `/api/auth/session` | Verify the current administrator session. |
| `POST` | `/api/auth/logout` | Clear the administrator session cookie. |
| `POST` | `/api/registrations` | Validate visitor details and create a patient/token; requires a UUID v4 `registrationKey` and rejects facilities configured as closed. Unconfigured hours produce a UI warning, not a registration block. Returns the generated timestamp, current serving token, queue position, and schedule-aware estimate when possible. Reusing the same key and details returns the same token. |
| `GET` | `/api/queue?hospitalKey=KEY` | Queue totals, serving/next token, completion/cancellation counts, facility status, doctor availability, and the next-token estimate; no patient list. |
| `GET` | `/api/tokens/T-001?hospitalKey=KEY` | Token status, generated timestamp, current serving token, people ahead, doctor and estimate; no patient name or contact details. |
| `POST` | `/api/support` | Validate and store a support request. This does not send notifications. |
| `GET` | `/api/hospitals` | Directory records currently stored in the database. |

## Administrator routes

All routes below require a verified administrator session with the `admin: true` claim in hosted/production mode:

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/patients` | List patient records. |
| `GET` | `/api/tokens?hospitalKey=KEY` | List queue tokens and associated patient details. |
| `PUT` | `/api/queue/limit` | Set a queue's maximum registration count. |
| `PUT` | `/api/queue/availability` | Set or clear a facility's opening/closing times and working days. |
| `POST` | `/api/doctors` | Add a doctor schedule, including specialization, availability, working days, hours, and consultation duration. |
| `PUT` | `/api/doctors/:id` | Update a doctor schedule. |
| `DELETE` | `/api/doctors/:id?hospitalKey=KEY` | Deactivate a doctor schedule; active consultations must finish first. |
| `POST` | `/api/queue/next` | Assign the next waiting token to an available scheduled doctor and mark it `Serving`. |
| `PUT` | `/api/tokens/:id/status` | Mark a waiting/serving token `Served` or `Cancelled`. |
| `DELETE` | `/api/queue?hospitalKey=KEY` | Archive the selected queue's active tokens and reset its limit. Patient/token history and schedules are preserved; subsequent token numbers continue from the historical maximum. |
| `GET` | `/api/support` | Retrieve the latest support requests for staff review. |
| `POST` | `/api/emergency` | Legacy staff-only data endpoint. It is not connected to the public Emergency page and cannot dispatch help. |

## Validation and errors

Request JSON is limited to 16 KB. Invalid JSON, invalid input, unknown queues, missing tokens, and queue-capacity errors return JSON with `success: false` and an appropriate HTTP status. Registration validates names, ages, phone numbers, departments, and queue limits on the server as well as in the browser.

All schedule weekdays use JavaScript numbering (`0` Sunday through `6` Saturday). The server evaluates facility and doctor schedules in `Asia/Kolkata`. Waiting estimates are calculated from current waiting/serving tokens and configured doctor durations and schedules; they are unavailable when those inputs do not provide a valid future consultation slot.
