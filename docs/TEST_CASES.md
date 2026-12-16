# Test cases

Automated tests run with `npm --prefix backend test`. They use temporary SQLite databases and synthetic data; they do not validate a real Firebase project or Cloud SQL instance.

| ID | Area | Expected result | Current verification |
|---|---|---|---|
| AUTH-01 | Missing administrator session | Production middleware rejects protected requests with 401. | Automated middleware test. |
| AUTH-02 | Signed-in non-admin | API rejects the user with 403. | Automated middleware test. |
| AUTH-03 | Verified administrator claim | API permits the request. | Automated middleware test with injected verifier. |
| AUTH-04 | Cross-origin mutation | Production middleware rejects state-changing requests from an unapproved or missing origin. | Automated middleware test. |
| REG-01 | Invalid registration fields | Server rejects invalid name/age/phone/department. | API integration test. |
| REG-02 | Valid registration | Creates a patient and next queue token. | API integration test. |
| REG-03 | Two facilities | Each facility has its own token sequence and limit. | API integration test. |
| QUEUE-01 | Status lookup | Returns token status and waiting position without patient name/phone. | API integration test. |
| QUEUE-02 | Call next | Changes the earliest waiting token to served. | API integration test. |
| QUEUE-03 | Reset | Archives only the selected facility's active tokens, preserves patient/token history and schedules, resets its limit, and continues token numbering. | API integration test. |
| SUPPORT-01 | Valid support request | Stores a request and returns a confirmation. | API integration test. |
| SUPPORT-02 | Staff inbox | Returns stored requests only through the protected route in production. | Route policy reviewed; add Firebase integration test before release. |
| DB-01 | Legacy SQLite migration | Existing unassigned records remain in the legacy queue. | API integration test. |
| DB-02 | PostgreSQL/Cloud SQL | Schema creation, migrations, concurrent registration and restart persistence work. | Must be run against a disposable PostgreSQL database before release. |
| UI-01 | Responsive layout | Test phone, tablet, and desktop sizes without horizontal overflow. | Manual browser test required. |

Use synthetic data only. Reset tests must use an isolated test database and verify that patient/token history is preserved. Emergency guidance is not an emergency-response channel.
