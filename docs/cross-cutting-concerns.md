# Cross-Cutting Concerns and Follow-Up Work

## Notifications & Communications
- **MVP**: Basic email notification triggered when request status reaches `awaiting_pickup` or `out_for_delivery`. Use Nodemailer with SMTP provider (e.g., Mailgun or AWS SES). Template includes request title, status, and pickup/delivery details.
- **Phase 2**: Real-time notifications via Socket.IO. Subscribe teachers to rooms keyed by `user_id`, staff to `district_id` rooms. Integrate with front-end toast system defined in [`docs/ui-ux-flows.md`](docs/ui-ux-flows.md).
- **Future**: SMS integration for urgent delivery updates, digest emails summarizing requests nearing due dates.

## Auditing & Compliance
- Persist all critical actions (login, status transitions, assignment changes) in `audit_log` table with `actor_id`, `action`, `metadata`, `ip_address`, and timestamp.
- Ensure `request_status_history` captures notes for compliance. Provide admin UI to filter by timeframe.
- Retain logs for minimum 12 months; consider exporting to external log storage (e.g., Fly log shipping to Axiom) for immutable retention.
- Support FERPA-compliant handling of teacher data: minimal storage of PII, secure transport, deletion policies.

## Security Enhancements
- Utilize `helmet` with refined CSP to include new front-end bundles while preventing inline injection (move inline scripts to hashed or external files).
- Rate limiter per IP for upload and admin endpoints: e.g., `max: 30` per 15 minutes.
- Validate all inputs via schema validation (e.g., `zod` or `joi`). Reject unexpected fields to avoid mass-assignment vulnerabilities.
- Implement file antivirus scanning before allowing staff access (Phase 2). For MVP, restrict to PDF and rely on metadata analysis.

## Observability
- Structured logging (`pino`) with correlation IDs per request and include `district_id` for tracing.
- Expose metrics endpoint (`/metrics`) instrumented by `prom-client` to track request volume, processing times, and error counts; integrate with Fly Prometheus add-on or external monitoring.
- Error tracking via Sentry or similar, capturing stack traces and user context (without storing sensitive tokens).

## Performance & Scalability
- Queue heavy operations (PDF parsing, large file uploads) off the main thread using worker queues (BullMQ with Redis) in future phases. For MVP, monitor CPU usage and enforce file size limit.
- Introduce caching layer for frequently accessed district configurations (in-memory cache with TTL).
- Plan for eventual multi-region deployment by ensuring session mechanism is stateless and object storage has cross-region support.

## Compliance & Data Governance
- Draft data retention policies: e.g., delete completed requests and PDFs after 90 days unless marked for long-term archival by admins.
- Provide teachers with ability to export their request history as CSV for transparency.
- Document incident response plan covering data breaches and service downtime.

## Testing Strategy
- Unit tests for services (Auth, Request, Status) using Jest and Sequelize test helpers.
- Integration tests hitting Express routes with Supertest, verifying district scoping and persona restrictions.
- End-to-end smoke tests (future) with Playwright covering teacher submission and staff fulfillment flows.
- Load testing (later) using Artillery or k6 to validate concurrency overhead.

## Documentation & Support
- Update README to reflect Print Center focus, refer to new docs located in `docs/`.
- Maintain runbooks for deploying, rotating secrets, handling Fly Postgres failover.
- Provide troubleshooting guide for Clever SSO (token issues, scope changes).

## Roadmap Items (Post-MVP)
- Inventory management for paper/toner consumption.
- Support for additional file formats (DOCX) with conversion pipeline.
- Integration with district SIS schedule data to auto-populate delivery locations/hooks.
