# Testing Guide

## Automated checks

From the project root, run:

```powershell
npm --prefix backend test
```

The backend test script runs the Node.js test suite and syntax checks for the backend and frontend JavaScript. Tests cover Firebase admin middleware decisions, API validation, registration, per-facility token sequences and limits, serving tokens, queue reset behavior, support-request persistence, and migration of old records to the legacy queue. Integration tests use temporary SQLite databases.

The tests use generated data and should not require changing the normal `database/queue_management.db` file. PostgreSQL/Cloud SQL integration has not been run unless a test database is explicitly provisioned and configured.

## Manual acceptance checklist

Start the app using the instructions in the [User and Operator Guide](USER_GUIDE.md), then verify:

1. The home page and navigation load.
2. **Get Token** loads the facility list, and changing facility updates available departments.
3. A valid test registration receives a token. Invalid names, ages, phone numbers, departments, and missing required fields are rejected.
4. Register a second test patient at the same facility and check that tokens advance in order.
5. Register at a different facility and confirm its token sequence starts independently.
6. **Check Queue** requires the same facility and token and shows the appropriate waiting position.
7. **Admin** shows data for the selected facility; marking a token served updates its status and queue counters.
8. A queue limit can be changed within the accepted range, but not below the number already registered.
9. Reset a disposable test queue and confirm only that queue's active tokens are archived, patient/schedule history remains, and its limit returns to 50.
10. Submit a support request and confirm it is stored and visible only in the signed-in staff inbox. Review the Emergency page and confirm it directs urgent cases to emergency services; do not treat it as a monitored request channel.
11. Refresh the page and confirm the demo data persists.
12. Check the layout at desktop, tablet and mobile viewport widths.
13. In a configured Firebase project, sign in with an administrator account, confirm a non-admin account is rejected, and verify protected API requests reject missing, expired, revoked and non-admin session cookies. Confirm cross-origin state-changing requests are rejected.
14. On a disposable PostgreSQL database, test initialization, registration under concurrent requests, queue limits, queue reset, and restart persistence before using Cloud SQL.

## Safe test data

Use fictional names and phone numbers reserved for testing in your own environment. Do not enter real patient details. Automated reset tests use temporary SQLite databases and verify that patient and token history is preserved.

## Reporting a test result

When recording results, note the date, Node.js version, command or checklist step, expected result, actual result, and any error output. Do not attach real patient data, database contents, credentials, or other sensitive information to a bug report.
