# QueueCare User and Operator Guide

QueueCare is a demonstration for coordinating health-camp queues across listed hospitals and clinics. Each facility has a separate token sequence and queue. It is not a clinical record system and must not be used with real patient information.

## Start the demo

1. Install Node.js 20.17 or later.
2. From the project root, install the backend dependencies:

   ```powershell
   npm --prefix backend install
   ```

3. Start the website and API:

   ```powershell
   npm --prefix backend start
   ```

4. Open <http://localhost:5051> in a browser. Keep the terminal open while using the site.

The server creates or initializes the local SQLite database automatically. Open the site through this URL, not by opening `frontend/index.html` directly. Stop the server with Ctrl+C in the terminal. The local Admin view is intentionally unauthenticated for localhost demonstrations only; never expose this local mode to a network.

## Patient workflow

1. Choose **Get Token**.
2. Select the hospital or clinic, then choose a department.
3. Check the facility status. Registration is blocked when it is marked closed. If its hours are unconfigured, confirm it is open with the facility; staff schedules are needed for accurate availability and wait estimates.
4. Enter the requested information and submit the form. Use test data only.
5. Keep the facility name, token number, generation time, and estimate shown after registration.
6. Choose **Check Queue**, then select the same facility and enter the token to see its current status and estimate.
7. Use **Hospitals & Clinics** to review directory details. Call the facility to confirm its hours and services.

Tokens are unique only within a facility; the same number may exist in another facility's queue. Queue limits are per facility and do not renew automatically each day.

## Staff and admin workflow

In a hosted configuration, the **Admin** page signs in through the backend and requires a Firebase Authentication account with the server-verified `admin: true` custom claim. The browser stores only a Secure, HttpOnly session cookie; no Firebase API key is needed in frontend files. In local SQLite development, Admin remains unauthenticated and is limited to localhost.

1. Select a facility in **Manage queue**. Use **Legacy / unassigned registrations** only to inspect older registrations that were not assigned to a facility.
2. Set verified facility opening/closing times and working days. Add doctor profiles with availability, specialization, hours, working days, and consultation duration.
3. Review the registered patient list, current serving/next token, queue counters, and schedule-aware estimate.
4. Select **Call next patient** when a scheduled doctor is available. Mark the consultation complete afterward; cancel a waiting token when needed.
5. Update **Queue registration limit** if necessary. The configured limit applies to that facility's queue.
6. At the end of a camp/session, reset the active queue to archive its tokens and restore the queue limit.

The authenticated Admin view also displays stored customer-support requests. Review them as part of a defined support process; the app does not send notifications.

**Reset archives the selected facility's active queue.** Patient registrations and token history are preserved, as are doctor schedules and facility hours. The queue's active counts are cleared, its limit returns to 50, and future token numbers continue after the last number used. Other facilities, support requests, and emergency requests are unchanged.

Support requests are saved in the database, but the demo does not send alerts or provide live monitoring. The Emergency page gives contact guidance; it does not accept or dispatch emergency requests. For a medical emergency, do not wait for a queue token; call local emergency services immediately.

## Who manages a real deployment?

In an actual multi-facility service, the service owner would operate hosting, updates, backups, and technical support. Each facility would need designated staff to manage only its own queue, and a designated system administrator would manage facilities and staff access.

Hosted Admin access uses Firebase Auth, but the current claim grants global administrator access; facility-specific staff permissions are not implemented. Local mode has no authentication. The local SQLite database is not a production hosting or backup solution. Hosted PostgreSQL requires Cloud SQL and Secret Manager configuration.

Before any hospital rollout, the organization must arrange and verify, at minimum:

- Authentication for staff and administrators, with access limited to their facility and assigned role.
- Secure hosting and transport, database protection, backup and recovery procedures, and controlled retention/deletion.
- Privacy, security, and operational review appropriate to the patient information and jurisdiction.
- Verified facility names, departments, contacts, hours, queue procedures, and a support/escalation process.
- Staff training and a tested process for starting, monitoring, and closing each camp queue.

Do not expose this demo to the internet or enter real patient information. A production deployment requires implementation and validation of the safeguards above; this guide does not certify the application for clinical or production use.
