# Print Center

Print Center is a multi-tenant print request management platform for K-12 districts. It pairs Clever District SSO authentication with a queue-driven workflow that helps teachers submit jobs, central print staff fulfill them, and administrators monitor throughput across districts.

## What You Can Do Today

- **Authenticate with Clever SSO** to fetch live user, profile, and district metadata for bootstrapping accounts.
- **Inspect the raw Clever payload** in a friendly dashboard that highlights teacher, staff, and admin-relevant fields.
- **Store user personas** extracted from Clever roles for downstream authorization logic (`services/role-mapping.js`).
- **Run the database layer** with Sequelize models for users, districts, and persona assignments (see `models/index.js`).
- **Follow the architecture plans** in `docs/` to extend into a full request submission and fulfillment system.

## Architecture Snapshot

| Layer | Purpose | Status |
| --- | --- | --- |
| Express app (`server.js`) | Handles Clever OAuth flow, serves the SPA shell, and will evolve into modular routers. | Implemented for OAuth; extensions in progress |
| Service layer | Auth, user, request, status, delivery, and file services for business rules. | Planned (`docs/backend-architecture.md`) |
| Data access | Sequelize models for core entities plus tenant-aware repositories. | Core models present; request models upcoming |
| Front-end (`public/index.html`) | Displays Clever session data and will host the Print Center UI. | Demo dashboard available |
| Background workers | Queue processor for heavy tasks like PDF parsing or batch updates. | Future phase |

## Getting Started

### Prerequisites

- Node.js 18+
- npm 9+
- Clever developer account with an OAuth application configured for District SSO
- Optional: Postgres database (SQLite is the default for local development)

### Installation

```bash
npm install
```

### Configuration

Create a `.env` file from the sample:

```bash
cp .env.example .env
```

Populate the following variables:

- `CLEVER_CLIENT_ID` and `CLEVER_CLIENT_SECRET` from the Clever developer portal
- `CLEVER_REDIRECT_URI` matching your Clever app (defaults to `http://localhost:3000/auth/clever/callback`)
- `PORT` for the Express server (defaults to `3000`)
- Database settings:
  - Use the provided SQLite defaults for local development
  - Set `DATABASE_URL` and `DB_DIALECT=postgres` for Fly.io or other production deployments
  - Toggle `DB_SSL` and `DB_SSL_REJECT_UNAUTHORIZED` if your Postgres provider requires SSL

### Run the App

```bash
# Development (auto-reload)
npm run dev

# Production-style
npm start
```

Visit `http://localhost:3000` and initiate Clever login. After authenticating, the dashboard shows the data returned from Clever and persists it to `localStorage` for inspection.

## Database Notes

- Sequelize automatically creates the SQLite database at `.data/print-center.sqlite` when run locally.
- `models/index.js` defines `User`, `District`, and `DistrictUser` join records, enabling multi-district persona coverage.
- Call `require('./models').sync()` during initialization (or use migrations when they are added) to materialize tables.
- Planned tables for print requests, status history, and delivery preferences are described in `docs/data-persistence.md`.

## Planned Capabilities

Upcoming milestones guided by the architecture docs:

1. Extract OAuth handling into `AuthService` and issue secure sessions.
2. Add API routers for teacher, staff, and admin personas with role-aware middleware.
3. Implement print request submission with PDF upload, validation, and status lifecycle enforcement.
4. Build staff queue dashboards and delivery workflows.
5. Introduce analytics endpoints and background workers for heavy processing.

## Development Workflow

- Lint: `npm run lint`
- Tests (placeholder): `npm test`
- Coverage report: `npm run test:coverage`
- Audit dependencies: `npm run audit`

## Reference Documentation

- `docs/backend-architecture.md` – service layering, routes, and sequencing
- `docs/cross-cutting-concerns.md` – security, logging, and compliance considerations
- `docs/data-persistence.md` – entity model and table breakdown
- `docs/personas-tenancy.md` – Clever role mapping and multi-district tenancy controls
- `docs/ui-ux-flows.md` – planned journeys for teachers, staff, and admins
- `docs/fly-infrastructure.md` – deployment expectations for Fly.io

## Troubleshooting

| Issue | What to Check |
| --- | --- |
| "Missing required environment variables" | Verify `.env` values for Clever credentials and database settings |
| OAuth callback errors | Ensure Clever app redirect URI matches `CLEVER_REDIRECT_URI` exactly |
| Login succeeds but no data shows | Inspect browser console for `localStorage` access issues or parse errors |
| SQLite file not created | Confirm the process has write access to `.data/` and the `SQLITE_STORAGE_PATH` directory exists |
| Postgres connection failures | Set `DATABASE_URL`, enable `DB_SSL` when required, and confirm credentials |

## Contributing

1. Fork the repository.
2. Create a feature branch: `git checkout -b feature/my-update`.
3. Run linting/tests locally.
4. Commit with clear messages and open a pull request.

## License

ISC License. See `package.json` for details.
