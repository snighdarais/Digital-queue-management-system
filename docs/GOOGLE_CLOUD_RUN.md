# Firebase Hosting and Cloud Run preparation

This is a deployment guide, not a deployment. Do not provision paid Google Cloud resources or publish the app without the project owner's approval.

## Architecture

- Firebase Hosting serves the static frontend from `frontend/`.
- Hosting rewrites `/api/**` to the Cloud Run service `queuecare-api` in `asia-south1`. Change the service name/region in `firebase.json` if you choose different values.
- Cloud Run runs the existing Node.js/Express backend from the root `Dockerfile`.
- Cloud SQL for PostgreSQL stores hosted queue and support data. The local SQLite database is not copied into the container and is not durable Cloud Run storage.
- Firebase Authentication signs staff in through the backend. The backend verifies the Firebase ID token, requires the `admin: true` custom claim, and issues a Secure, HttpOnly session cookie. Public registration, support submission, aggregate queue counts, and token status lookup are intentionally available without staff sign-in.

The Cloud Run service must accept requests routed by Hosting. Do not rely on Cloud Run IAM as the only protection: backend Firebase session checks protect staff routes even when the service URL is reachable directly. The browser does not need Firebase client configuration. Public endpoints still need rate limiting, monitoring, privacy controls, and operational review before a real release.

## Required configuration

1. Select an existing Firebase project. Enable Email/Password sign-in and add the eventual `*.web.app` domain to authorized domains.
2. Keep the Firebase project's Web API key on the server only. Add it to Secret Manager as `FIREBASE_WEB_API_KEY`; do not add it to frontend code or commit it. The backend uses it to call Firebase Authentication over HTTPS.
3. Create the Cloud SQL PostgreSQL database and user only after approving the applicable cost. Store the complete `DATABASE_URL` in Secret Manager, using the Cloud SQL connection name/socket format and URL-encoding special characters in credentials.
4. Configure the Cloud Run runtime service account for Cloud SQL connectivity and Firebase Authentication token verification. Use Application Default Credentials; do not copy a service-account JSON file into the repository or image.
5. Set `NODE_ENV=production`, `FIREBASE_PROJECT_ID`, and `PUBLIC_ORIGIN` on Cloud Run. `PUBLIC_ORIGIN` must be exactly the public HTTPS Firebase Hosting origin, without a trailing slash (for example `https://YOUR_PROJECT_ID.web.app`). Set `DATABASE_URL` and `FIREBASE_WEB_API_KEY` from Secret Manager. The container fails to start if required settings are absent or the origin is invalid.
6. Create administrator accounts in Firebase Authentication. Obtain each account's Firebase Auth UID and assign the `admin: true` custom claim using authorized Application Default Credentials:

   ```powershell
   $env:FIREBASE_PROJECT_ID = "YOUR_EXISTING_PROJECT_ID"
   npm --prefix backend run set-admin-claim -- FIREBASE_AUTH_UID
   ```

   Do not send passwords, service-account keys, or database credentials in chat or commit them to Git.

## Deployment sequence (do not run without approval)

1. Install the Google Cloud CLI and Firebase CLI; authenticate and select the existing project. Enable Cloud Run, Cloud Build, Artifact Registry, Cloud SQL Admin, and Firebase Authentication APIs as needed.
2. Provision Cloud SQL and set up its database/user, backups, and access policy. This is a paid-service step; obtain approval first.
3. Run the PostgreSQL schema initialization against the configured database. The application initializes its tables on startup, but it does **not** copy existing SQLite records into PostgreSQL. Plan and test any data migration separately.
4. Build and deploy the API container to Cloud Run with its Cloud SQL connection, runtime service account, environment settings, and Secret Manager binding. The service name and region must match `firebase.json`.
5. Test health, public routes, and Firebase-protected routes directly and through the Hosting rewrite. Ensure non-admin accounts cannot list patient data or mutate queues.
6. Select the existing Firebase project and preview Hosting:

   ```powershell
   firebase use --add
   firebase emulators:start --only hosting
   ```

7. Test registration, queue lookup, support submission/inbox, admin authentication, queue actions, and mobile layouts with synthetic data. Review privacy, retention, backup/restore, monitoring, facility information, and emergency procedures.
8. Only after a separate approval, publish Hosting:

   ```powershell
   firebase deploy --only hosting
   ```

No project, database, or service has been provisioned and no deployment has been run as part of this preparation.
