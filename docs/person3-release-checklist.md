# Person 3 release checklist

## Implemented in the repository

- Private proof upload and authorized signed viewing; startup/readiness verifies the configured proof bucket is private.
- Versioned verification submissions, regulated-category admin review, reasoned decisions, audit events, and rejection behavior.
- Vendor listing lifecycle, stock allocation guards, verified public marketplace, and a listing detail route.
- Idempotent reservation, conditional stock decrement, cancellation/restock, vendor confirmation/fulfillment, `SOLD` transition after all reservations clear, and fulfilled-only recovery metrics. Payments are out of scope.
- Vendor/admin workflow screens and persisted admin metrics.
- Development-only localhost fallback; deployed frontend requires the configured API URL.
- Seven-day configurable orphan-proof retention and a dry-run-first cleanup command.
- Render API blueprint, Vercel SPA routing, gated staging release workflow, PostgreSQL integration coverage, and smoke/rollback instructions.

## Validation completed

- Backend and frontend typechecks passed.
- Backend tests passed: 44 passed; 4 gated PostgreSQL integration tests skipped because no staging database credentials are available locally. Backend build passed.
- Frontend tests passed: 8 passed. Frontend production build passed.
- `git diff --check` passed. The GitHub Actions, Render, and Vercel configuration files were parsed successfully.
- The gated PostgreSQL integration workflow covers proof upload/review, verified listing publication, access control, order concurrency, cancellation after pause, fulfillment, and listing closure. It runs in CI with the configured PostgreSQL service and against the staging service through the release workflow.
- Person 2 reports the dedicated Supabase project has the schema migrations, access revocations, indexes, and private proof bucket. See [Supabase staging setup](supabase-backend-staging.md).

## Remaining external setup and live acceptance

### Person 2

1. Baseline the four already-applied Supabase migrations in Prisma history and verify `prisma migrate status`.
2. Put `DATABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the backend host's secret manager, then create the Render service from `render.yaml` and provision the admin privately.
3. Confirm the runtime DB role can use the app tables while Supabase Data API roles remain denied. Configure backups and complete a restore rehearsal.

### Person 3

1. Create the Vercel project at `code/frontend`, set `VITE_API_BASE_URL` to the Render API origin, and set Render `FRONTEND_ORIGIN` to the Vercel origin.
2. Configure the GitHub `staging` environment and run the release workflow after Person 2 baselines migrations.
3. Against the live services, verify real proof upload/storage/signed access, admin review, listing detail/publication, reservations, cancel/restock, vendor fulfill, metrics, and restart persistence.
4. Schedule the proof orphan cleanup as a restricted maintenance task after reviewing its staging dry-run.

### Shared release owner

Configure uptime/error alerts and the Supabase backup schedule supported by the selected plan; verify HTTPS, CORS, secrets, `/api/ready`, and rollback in staging. The API and frontend are not deployed yet.

## Boundary

The repository and staging release workflow are prepared, but they do not supply database/service credentials or create hosted services. Supabase hosts the database and proof storage; Render hosts the Express API; Vercel hosts the frontend. The order workflow reserves stock and does not collect payment.
