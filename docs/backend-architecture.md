# Backend Architecture Plan

## Overview
The current Express app ([`server.js`](server.js)) is dedicated to Clever OAuth callbacks and statically serves [`public/index.html`](public/index.html). The Print Center MVP requires a modular backend that handles authentication, request management, file uploads, and fulfillment workflows while maintaining district isolation.

## Layered Structure
1. **API Gateway Layer (Express Routers)**
   - `authRouter`: manages Clever login, session issuance, and logout.
   - `teacherRouter`: handles request submission, document uploads, and teacher history.
   - `staffRouter`: surfaces district queues, status updates, and assignment actions.
   - `adminRouter`: provides district configuration, staff assignments, and analytics preview.
   - `healthRouter`: readiness and liveness probes for Fly.io.

2. **Service Layer**
   - `AuthService`: wraps Clever OAuth dance, user persistence, session claims, and role mapping (leveraging [`fetchCleverUserData()`](server.js:101) logic).
   - `UserService`: handles persona resolution, district assignments, and profile updates.
   - `RequestService`: orchestrates creation of print requests, integrates file upload metadata, ensures transactional integrity with history entries.
   - `StatusService`: enforces lifecycle transitions, permission validation, and triggers notifications.
   - `DeliveryService`: manages delivery-specific fields, due date validation, and location preferences.
   - `FileService`: validates PDFs, extracts metadata, uploads to object storage, and issues signed URLs for previews.
   - `NotificationService` (Phase 2 ready): emits events for email/websocket handlers.

3. **Data Access Layer**
   - Sequelize models defined in `models/` with repositories that enforce tenant scoping.
   - Shared query helpers to automatically insert `district_id` filters.

4. **Background Execution**
   - `queueWorker` (future): processes long-running jobs such as PDF processing or bulk status updates. For MVP can be synchronous.

## Authentication & Sessions
- Reuse Clever SSO login route; after token exchange, persist user and issue an application session cookie (HTTP-only, secure).
- Session payload includes `user_id`, `personas`, and active `district_id`.
- Middleware `requirePersona(persona)` guards routes by verifying session claims.
- Token refresh: since Clever tokens are short-lived and not required after initial data fetch, we keep minimal session state and rely on re-login if needed.

## API Endpoints (MVP)
### Auth
- `GET /auth/clever` – redirect to Clever OAuth (existing).
- `GET /auth/clever/callback` – handle OAuth, persist user, create session, redirect to app shell.
- `POST /auth/logout` – destroy session.

### Teacher-Facing
- `GET /api/requests` – list teacher’s requests.
- `GET /api/requests/:id` – fetch specific request (ownership enforced).
- `POST /api/requests` – create new request, accepts metadata, uses multipart upload for PDF.
- `POST /api/requests/:id/cancel` – cancel if status allows.

### Staff/Admin
- `GET /api/districts/:districtId/queue` – list pending requests (scoped).
- `POST /api/requests/:id/claim` – assign to staff user.
- `POST /api/requests/:id/status` – transition request (Validations via `StatusService`).
- `POST /api/requests/:id/delivery` – record delivery details (location, time).
- `GET /api/analytics/overview` – simple counts for dashboard (Phase 1 minimal metrics).

### Shared
- `GET /api/delivery/preferences` – teacher defaults.
- `POST /api/delivery/preferences` – create/update preference.
- `GET /api/me` – returns session user with personas and district coverage.

## File Upload & Validation Flow
1. `POST /api/requests` uses multipart form-data with PDF file.
2. Middleware stack:
   - Authentication & persona check (`teacher`).
   - `UploadMiddleware` (Multer or Busboy) verifying MIME type and size (≤ 50MB).
   - `ValidationMiddleware` ensuring request body fields.
3. Service steps:
   - Create request record in `draft` status (transaction start).
   - Upload file to S3-compatible storage via `FileService` (generate `file_key`, compute hash).
   - Parse metadata using `pdf-parse`, store summary in `metadata`.
   - Update request status to `submitted`, append history entry.
   - Commit transaction.

4. Error handling: if upload fails, roll back DB transaction and ensure no orphaned files (use try/catch with cleanup).

## Status Lifecycle Enforcement
- `StatusService` maintains a map of allowed transitions and persona permissions:
  - Teacher: `submitted` → `cancelled`.
  - Staff: `submitted` → `queued`/`in_progress`; `in_progress` → `awaiting_pickup`/`out_for_delivery`; etc.
  - Admin: full override but logged.
- All transitions recorded in `request_status_history` with actor ID and optional note.
- Delivery requests require `delivery_option = delivery` and must include due date/time.

## Security & Compliance
- Helmet & rate limiting remain; expand rate limiting for upload endpoints (`express-rate-limit`).
- Enforce content security policy for new admin UI assets.
- Require HTTPS (Fly). Ensure cookies set with `Secure`, `SameSite=Lax`.
- Data scoping by district in every query; implement integration tests to prevent cross-district leakage.
- PDF scanning (future enhancement): consider antivirus scanning (e.g., ClamAV) or 3rd-party service before making files available to staff.

## Logging & Monitoring
- Structured logging (e.g., `pino`) for requests, transitions, and errors.
- Audit logs stored in DB via `request_status_history` plus optional `audit_log` table for admin actions.
- Expose `/health` (quick check) and `/ready` (verifies DB connectivity) for Fly load balancer.

## Implementation Sequencing
1. Extract OAuth logic from [`server.js`](server.js) into `AuthService` while maintaining existing functionality.
2. Introduce Express app re-structure with routers (`/routes/auth.js`, `/routes/teacher.js`, etc.).
3. Integrate Sequelize configuration and models.
4. Implement file upload pipeline and request creation endpoint.
5. Build queue endpoints for staff/admin with status transitions.
