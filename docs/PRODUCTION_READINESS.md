# Production Readiness Checklist

## Current status

The repository is a demonstration and is **not ready for use by a hospital or clinic with real patient information**. Hosted admin routes verify Firebase-backed HttpOnly session cookies and require the `admin: true` custom claim when `NODE_ENV=production` or `DATABASE_URL` is set. State-changing requests must also match `PUBLIC_ORIGIN`. Local SQLite development intentionally remains unauthenticated and must stay bound to localhost. Facility-specific staff roles, privacy operations, abuse controls, and independent security review are still outstanding. Support requests are stored for the authenticated staff inbox but are not monitored outside that workflow. The Emergency page gives contact guidance; it does not dispatch help.

Do not use the current demo for real care or real patient records. Do not expose a deployment until project credentials, Cloud SQL, Firebase Authentication, API routing, backups, privacy controls, and security testing have been configured and reviewed.

## Required before any real deployment

### Identity and access

- Configure Firebase Email/Password sign-in, administrator account lifecycle controls, and safe credential recovery. Hosted backend sign-in uses an HttpOnly cookie; keep `FIREBASE_WEB_API_KEY` in Secret Manager, never in the frontend.
- Enforce authorization on the server for every protected endpoint; hiding frontend controls is not access control.
- Restrict each staff account to its assigned facility and role, including patient lists, token status updates, limits, and queue resets.
- Protect administrative actions such as queue reset with confirmation and an auditable record.

### Data protection and privacy

- Determine which personal information is necessary; minimize collection and retention.
- Obtain appropriate privacy, legal, and security review for the organization and jurisdiction.
- Protect data in transit and at rest using an approved hosting and database design.
- Authorize the Hosting domain, assign `admin: true` only to approved staff, set the exact HTTPS `PUBLIC_ORIGIN`, and run Cloud Run with a dedicated service identity.
- Store `DATABASE_URL` in Secret Manager, enable Cloud SQL connectivity, and confirm the Cloud SQL instance has encryption, backups, restore testing, and least-privilege access.
- Confirm production uses `NODE_ENV=production`; local unauthenticated development mode must never be exposed.
- Define retention, deletion, access, incident response, and backup procedures.
- Restrict and audit access to patient data and avoid logging sensitive request bodies.

### Hosting and operations

- Select a production hosting and database platform with defined ownership and support.
- Configure TLS, secrets management, dependency updates, firewalling, and environment-specific configuration.
- Establish automated backups and prove recovery through restore testing.
- Add rate limiting and abuse monitoring for public registration, support, and authentication endpoints.
- Add health monitoring, error alerting, capacity planning, and an incident response procedure.
- Define service availability, maintenance windows, and technical support responsibilities.

### Facility and care operations

- Obtain written approval from each participating facility and designate its queue operators.
- Verify facility names, departments, contacts, hours, and directory update ownership.
- Define camp start/end procedures, queue-full handling, identity checks, accessibility needs, and a fallback process if the system is unavailable.
- Provide staff training and patient instructions in the languages and formats required by the facilities.
- Keep emergency guidance separate from queue handling; emergency requests must never be treated as a monitored emergency channel unless a staffed response service is actually implemented and tested.

### Verification before launch

- Threat-model and security-test the deployed configuration, including authorization boundaries between facilities.
- Test the complete backup, restore, migration, and incident-response procedures.
- Load-test expected peak registration and queue usage.
- Perform accessibility and usability checks with representative users.
- Pilot with synthetic or otherwise approved data, obtain operational sign-off, and document rollback criteria.

## Useful future features

Once the organization and safety requirements are agreed, candidates for implementation include staff accounts and facility-scoped roles, audit history for queue actions, monitored support workflows, optional patient notifications, configurable languages, and a controlled facility directory editor. These are not present in the current demo and should be designed and reviewed before implementation.
