# MVP Data Persistence Plan for Print Center (Fly.io)

## Rationale for Postgres + Object Storage
- Fly.io provides managed Postgres clusters via `fly postgres create`, which matches our relational needs (users, requests, history) and works seamlessly with Sequelize.
- Object storage (S3-compatible such as Backblaze B2 or AWS S3) offers durable, scalable PDF storage without increasing the Fly VM footprint and supports signed URLs for restricted access.
- SQLite remains useful for local development and automated tests by leveraging Sequelize’s dialect flexibility.

## Logical Data Model
```mermaid
erDiagram
    USERS ||--o{ DISTRICT_USERS : serves
    USERS ||--o{ PRINT_REQUESTS : submits
    PRINT_REQUESTS ||--o{ REQUEST_STATUS_HISTORY : has
    DISTRICTS ||--o{ PRINT_REQUESTS : contains
    DISTRICTS ||--o{ DISTRICT_USERS : contains
    DELIVERY_PREFERENCES ||--o{ PRINT_REQUESTS : suggests

    USERS {
        uuid id
        text clever_user_id
        text email
        text full_name
        text roles_json
        timestamptz last_login_at
        timestamptz created_at
        timestamptz updated_at
    }

    DISTRICTS {
        uuid id
        text clever_district_id
        text name
        jsonb metadata
        timestamptz created_at
        timestamptz updated_at
    }

    DISTRICT_USERS {
        uuid id
        uuid user_id
        uuid district_id
        text persona -- teacher, staff, admin
        jsonb permissions_override
        timestamptz assigned_at
        timestamptz revoked_at
    }

    PRINT_REQUESTS {
        uuid id
        uuid teacher_id
        uuid district_id
        text title
        text instructions
        integer copies
        boolean duplex
        boolean color
        text paper_size
        text delivery_option -- pickup, delivery
        text delivery_location
        timestamptz due_at
        text file_key -- S3 object path
        text file_hash -- sha256 for dedupe/integrity
        jsonb metadata -- parsed PDF details
        text status -- enum
        uuid assigned_to -- staff user
        timestamptz submitted_at
        timestamptz completed_at
        timestamptz created_at
        timestamptz updated_at
    }

    REQUEST_STATUS_HISTORY {
        uuid id
        uuid request_id
        uuid actor_id
        text from_status
        text to_status
        text note
        timestamptz occurred_at
    }

    DELIVERY_PREFERENCES {
        uuid id
        uuid user_id
        uuid district_id
        text location_label
        text address
        text room
        timestamptz created_at
        timestamptz updated_at
    }
```

### Status Enum (initial set)
- `draft` (optional, before teacher final submission)
- `submitted`
- `queued` (awaiting staff assignment)
- `in_progress`
- `awaiting_pickup`
- `out_for_delivery`
- `completed`
- `cancelled`

## Sequelize Implementation Plan
1. **Dialect Configuration**  
   - Development: `sqlite::memory:` or local file for ease of setup.  
   - Production: `postgres` using Fly Postgres connection string from secrets.

2. **Models & Associations**
   - Models follow the schema above. Use snake_case columns via `underscored: true`.
   - Associations:
     - `User.hasMany(PrintRequest, { foreignKey: 'teacher_id' })`
     - `PrintRequest.belongsTo(User, { as: 'teacher', foreignKey: 'teacher_id' })`
     - `PrintRequest.belongsTo(User, { as: 'assignee', foreignKey: 'assigned_to' })`
     - `PrintRequest.belongsTo(District)`
     - `User.belongsToMany(District, { through: DistrictUser })`
     - `PrintRequest.hasMany(RequestStatusHistory)`

3. **Migrations & Seeders**
   - Use Sequelize CLI with timestamped migrations per table.
   - Seed initial statuses, demo districts, and test users for staging environments.

4. **PDF Storage Workflow**
   - Upload endpoint saves PDFs to object storage with key pattern: `district/{clever_district_id}/requests/{uuid}/{filename}`.
   - Store metadata (page count, dimensions) in `print_requests.metadata`.
   - Keep checksum (`file_hash`) for integrity verification and to support optional deduplication.
   - For local development fallback, use local filesystem under `/storage/{district_id}/`.

5. **Data Access Layer**
   - Implement repository or service layer to enforce district scoping and persona checks before any CRUD operations.
   - Use transactions when creating a request, saving status history, and uploading metadata to ensure atomicity.

6. **Retention & Cleanup**
   - Define lifecycle policies for object storage (e.g., archive or delete files 90 days after completion).
   - Provide admin tools for manual deletion.
   - On request cancellation before processing, trigger cleanup job to remove associated PDF.

## Fly.io Considerations
- Provision Postgres database (`fly postgres create`) and attach to the app; store connection string in `DATABASE_URL`.
- Configure S3 credentials via Fly secrets (`fly secrets set AWS_ACCESS_KEY_ID=…` etc.).
- Ensure Fly machines mount no persistent disk; rely on Postgres and S3 to keep the app stateless.
- For background cleanup tasks, consider a dedicated worker machine or scheduled jobs (e.g., GitHub Actions hitting secured maintenance endpoints).

## Next Steps
- Create Sequelize configuration files (`config/config.js`) to support both sqlite and postgres.
- Scaffold models/migrations in a follow-up implementation phase.
- Prototype file upload flow locally using a mock S3 (e.g., MinIO) to verify key structure and metadata extraction.
