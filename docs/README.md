# Project documentation

This folder contains the guides and handoff documents for the QueueCare health-camp queue demo.

| Document | Use it for |
| --- | --- |
| [User and Operator Guide](USER_GUIDE.md) | Starting the demo and using patient, queue, and Admin screens. |
| [Project Overview and Requirements](PROJECT_OVERVIEW.md) | Project purpose, users, current capabilities, scope, and requirements. |
| [Technical Design](TECHNICAL_DESIGN.md) | Application structure, data model, API routes, and implementation notes. |
| [Testing Guide](TESTING.md) | Running automated tests and following the manual acceptance checklist. |
| [Test Cases](TEST_CASES.md) | Expected outcomes and which cases are automated versus pending environment validation. |
| [API Documentation](API_DOCUMENTATION.md) | Public and administrator endpoints, authentication, and validation rules. |
| [Production Readiness](PRODUCTION_READINESS.md) | Gaps and controls to address before a real deployment is considered. |
| [Firebase Hosting and Cloud Run Preparation](GOOGLE_CLOUD_RUN.md) | Configuring Hosting, the Express API, Cloud SQL, Firebase Auth, and the approval-gated deployment sequence. |

## Important limitation

This is a local demonstration project. It has no staff authentication, authorization, facility-level data access control, or production operations setup. Use synthetic test data only. Do not expose it to the internet or use it for real patient records. Read [Production Readiness](PRODUCTION_READINESS.md) before discussing a rollout.
