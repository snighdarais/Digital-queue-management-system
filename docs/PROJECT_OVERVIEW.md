# Project Overview and Requirements

## Purpose

QueueCare is a web application demonstration for organizing patient registration and waiting queues at health camps. It models multiple Sullia-area hospitals and clinics, with an independent token sequence and queue for each listed facility.

The application is a queue-management demo. It does not provide medical advice, appointments with clinicians, electronic health records, emergency dispatch, or a verified source of facility information.

## Intended users

- **Patients or visitors** register for a queue, receive a token, and check their waiting position.
- **Camp or facility staff** view a queue, mark a token as served, and adjust a queue's registration limit.
- **Demonstration operator** starts the local web server and reviews saved demo data.

Hosted staff access uses Firebase Authentication, with an `admin: true` custom claim enforced by the API. Local-only development retains an unauthenticated Admin demo; never expose that mode to a network.

## Current capabilities

- Browse the application’s hospital and clinic directory.
- Select one of 14 configured facilities and a department allowed for that facility.
- Submit a registration and receive a facility-specific token.
- Check token status and the number of waiting tokens ahead.
- Review queue counters and registrations in the Admin view.
- Mark tokens as waiting or served, change a facility's limit, and reset one facility queue.
- Submit customer-support requests that are saved for authorized staff to review. The demo does not send notifications or provide a response service.
- View emergency guidance and call emergency services directly. The website does not accept or dispatch emergency requests.
- Keep local demo data in SQLite. Hosted configuration uses PostgreSQL, but requires a provisioned Cloud SQL database and secrets.

Queue limits default to 50 and can be set from 1 to 1000. They do not renew automatically. Resetting a queue permanently removes its patient and token rows and restores that queue's limit to 50. Support and emergency requests are not removed by a queue reset.

## Functional requirements represented in the demo

1. The visitor can select a facility and only submit a department accepted for that facility.
2. The server validates registration fields and assigns the next token in that facility's queue.
3. The same token number may be used by different facilities; a lookup uses the facility and token together.
4. Queue status reports registered and waiting counts, the current served token, and a token's waiting position.
5. Staff can change a queue's limit without setting it below the current number of registrations.
6. Staff can mark tokens as waiting or served and reset the selected queue.
7. Support requests are persisted and visible in the authenticated staff inbox. Emergency guidance directs visitors to call emergency services and does not claim to monitor requests.
8. Existing records from the earlier single-queue schema remain in the legacy/unassigned queue after automatic migration.

## Basic non-functional expectations

- The frontend is served by the backend and adapts to desktop and mobile screen sizes.
- The server performs input validation in addition to browser-side form validation.
- SQLite provides persistence for local demonstrations; hosted deployments use PostgreSQL when configured.
- API request bodies are limited to 16 KB, and invalid JSON receives an error response.

These are implementation details, not guarantees of production availability, scalability, accessibility certification, or regulatory compliance.

## Out of scope in the current version

- Facility-specific staff roles and access isolation are not implemented; the current Firebase claim grants global administrator access.
- Real-world operations, including privacy review, backup/recovery, monitoring, and data-retention controls, require project-specific setup.
- Automated SMS, email, or other alerts for queue changes or support requests.
- Real-time synchronization across independent devices or facilities.
- Appointment scheduling, clinical records, medical triage, or emergency response.
- Independently verified hospital directory content.

See [Production Readiness](PRODUCTION_READINESS.md) for the work required before considering real-world use.
