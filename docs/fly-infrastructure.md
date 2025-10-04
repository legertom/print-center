# Fly.io Infrastructure & Deployment Plan

## Application Topology
- **Primary App**: `clever-print-app` Fly application running Node/Express server (API + static assets).
- **Database**: Managed Fly Postgres cluster (`fly postgres create`) with one primary and optional read replica (future).
- **Object Storage**: External S3-compatible provider (Backblaze B2 or AWS S3) accessed via HTTPS; Fly machines remain stateless.
- **Certificates/DNS**: Fly-managed TLS certificates; custom domain optional.
- **Scaling Strategy**: Start with single machine (shared CPU 1x, 512MB or 1GB RAM) and autoscale vertically as needed. Horizontal scaling gated by session strategy (recommend cookie sessions backed by Postgres or redis replacement).

## Deployment Steps
1. **Initialize Fly App**
   ```bash
   fly launch --no-docker --copy-config
   ```
   - Answer prompts to keep existing `package.json` entrypoints.

2. **fly.toml Template**
   ```toml
   app = "clever-print-app"
   primary_region = "iad" # aligns with US East (close to Clever)
   kill_signal = "SIGINT"
   kill_timeout = 5

   [build]
     dockerfile = "Dockerfile" # to be added or use builders/node

   [env]
     NODE_ENV = "production"

   [http_service]
     internal_port = 3000
     force_https = true
     auto_stop_machines = true
     auto_start_machines = true
     min_machines_running = 1

   [[vm]]
     size = "shared-cpu-1x"
     memory = "1024"
   ```

3. **Dockerfile (future implementation)**
   - Multi-stage build:
     - Stage 1: Install dependencies, run tests/lint.
     - Stage 2: Production image with `node:20-alpine`, `npm ci --only=production`.
   - Set `CMD ["node", "server.js"]`.

4. **Postgres Provisioning**
   ```bash
   fly postgres create --name clever-print-db --region iad --initial-cluster-size 1 --vm-size shared-cpu-1x --volume-size 10
   fly postgres attach --app clever-print-app clever-print-db
   ```
   - Sync DATABASE_URL secret automatically.
   - Configure Sequelize to read `process.env.DATABASE_URL`.

5. **Secrets Management**
   ```bash
   fly secrets set CLEVER_CLIENT_ID=... CLEVER_CLIENT_SECRET=... CLEVER_REDIRECT_URI=https://clever-print-app.fly.dev/auth/clever/callback SESSION_SECRET=... S3_ACCESS_KEY=... S3_SECRET_KEY=... S3_ENDPOINT=https://s3.amazonaws.com S3_BUCKET=print-center-docs
   ```
   - Use strong random `SESSION_SECRET`.
   - Maintain environment-specific redirect URI for Clever dashboard.

6. **Object Storage Integration**
   - Choose provider:
     - Fly + Backblaze B2 (same region as Fly app).
     - AWS S3 (region: us-east-1 for low latency).
   - Configure bucket policy to deny public access; rely on signed URLs.
   - For local dev use `minio` for parity.

7. **Sessions & Scaling**
   - Adopt signed, encrypted cookies (e.g., `cookie-session`) with no server-side state to enable horizontal scaling.
   - Alternatively, introduce Fly Redis via `fly redis create` if session storage or job queues become necessary.

8. **CI/CD Pipeline**
   - Extend `.github/workflows/ci.yml` to include Fly deploy job triggered on `main` merges:
     ```yaml
     - name: Deploy to Fly
       uses: superfly/flyctl-actions@v1
       with:
         args: "deploy --remote-only"
       env:
         FLY_API_TOKEN: ${{ secrets.FLY_API_TOKEN }}
     ```
   - Manual `fly deploy` initially.

9. **Monitoring & Logging**
   - Use Fly logs (`fly logs`) and optionally ship structured logs to Grafana Loki via Fly’s logging endpoints.
   - Configure Fly `checks` for `/health` and `/ready`.
   - Enable alerts for CPU/memory via Fly dashboard.
   - Consider third-party monitoring (Axiom, Sentry) for error tracking.

10. **Backups & Maintenance**
    - Schedule Postgres backups via Fly platform (automatic daily snapshots).
    - For object storage, enable lifecycle policies and versioning.
    - Create maintenance playbooks for DB migrations (`fly ssh console -C "npm run migrate"`).

## Environments
- **Development**: Local machine with SQLite, local MinIO bucket; `.env` for credentials.
- **Staging (optional)**: Fly app `clever-print-app-staging`, separate Postgres cluster, preview environment for QA.
- **Production**: `clever-print-app`.

## Roadmap Considerations
- Add `fly secrets import` integration in deployment scripts.
- If background processing grows, create `clever-print-worker` Fly app using same Docker image but different entrypoint.
- Evaluate Fly Volumes only if temporary file staging required; prefer streaming to S3.
