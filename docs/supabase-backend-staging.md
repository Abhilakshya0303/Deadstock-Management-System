# Deadstock Supabase backend staging

Project: **Deadstock Management Staging** (`pdkurdhnggwbosnelqwb`) in the South Pole organization, region `ap-south-1`. API URL: `https://pdkurdhnggwbosnelqwb.supabase.co`. This is a separate project; the existing menu/staff Supabase project was not changed.

## Applied on 2026-11-28

- Applied the repository's `20260908000000_init` and `20261128000000_person2_order_audit` Prisma SQL through Supabase migrations.
- Applied `20261128010000_foreign_key_indexes` and `20261128020000_revoke_data_api_access` from this branch.
- Verified eight public application tables exist and have RLS enabled. No public policies are defined because the browser uses the Express API rather than Supabase Data API.
- Verified `anon` and `authenticated` lack SELECT on `users` and `orders`; the migration revokes all direct table privileges from those roles on all eight application tables. `service_role` retains access.
- Created private `verification-proofs` Storage bucket with a 5 MiB limit and JPEG, PNG, PDF MIME allowlist. Its repeatable SQL is in `code/backend/supabase/verification-proofs.sql`.
- Supabase security advisor reports only eight informational `rls_enabled_no_policy` findings, matching the deny-by-default API design. The five unindexed foreign-key findings were resolved by the index migration. Unused-index findings are expected while the new database is empty.

## Connect the Express backend

The repository root contains a Render Blueprint (`render.yaml`) for the staging API. It targets the `feature/supabase-backend-staging` branch, uses the Singapore region, and sets `/api/ready` as its health check. Apply the Blueprint in Render, then supply `DATABASE_URL`, `FRONTEND_ORIGIN`, and `SUPABASE_SERVICE_ROLE_KEY` as private environment values when prompted. The blueprint generates `JWT_SECRET` for the service. The free instance may sleep when idle, so use an always-on plan if the live demonstration requires a warm API.

The Supabase connector does not reveal the project's database password or backend secret API key. Obtain them from this project's Supabase dashboard and put them in a private host secret manager or local `code/backend/.env`, never in Git or chat. Set:

- `DATABASE_URL`: PostgreSQL URL for this project, using a runtime connection endpoint compatible with Prisma interactive transactions.
- `SUPABASE_URL=https://pdkurdhnggwbosnelqwb.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY`: backend-only secret key for private proof uploads and signed URLs.
- `JWT_SECRET`: independently generated random secret of at least 32 characters.
- `FRONTEND_ORIGIN`: exact HTTPS frontend origin.
- `NODE_ENV=production`, `JWT_EXPIRES_IN=1h`, and `SUPABASE_PROOF_BUCKET=verification-proofs`.

The migrations were applied through Supabase MCP. Its ledger lists five operations, including creation of the private Storage bucket. Prisma's `_prisma_migrations` table now contains the four SQL migrations with checksums matching the repository files; each is marked applied. The session connector cannot run Prisma CLI to independently confirm `migrate status` because it does not expose a database connection string. When connecting from Render, set `DATABASE_URL` and verify with `npx prisma migrate status` before deploying. The `db:baseline:supabase:*` scripts below are for a fresh project whose schema was applied outside Prisma; **do not run them against this already-baselined staging project**.

```powershell
cd code/backend
npm run db:baseline:supabase:init
npm run db:baseline:supabase:orders
npm run db:baseline:supabase:indexes
npm run db:baseline:supabase:security
npx prisma migrate status
```

Then run `npx prisma migrate status` and confirm all migrations are applied, followed by `npm run db:generate`, `npm run db:migrate`, backend tests/typecheck/build, and `STAGING_INTEGRATION=1` integration tests against this dedicated project. Use a private admin account through `npm run db:provision-admin`; never run `db:seed` in production.

## Boundaries still to verify

The API and frontend have since been deployed. The recorded live workflow includes account registration/sign-in, private proof upload, regulated-item manual review and approval, verified listing publication, buyer reservation, and vendor confirmation/fulfillment. Production cancellation/restock and metrics were not manually repeated; backup/restore rehearsal remains outstanding. The browser-only registration validation also needs a manual interaction check. Production startup checks the database and private proof bucket before listening; `/api/ready` checks them while running, and the server handles Render's `SIGTERM` shutdown by closing HTTP connections and disconnecting Prisma.

The repository includes a Render API Blueprint, Vercel SPA routing, and a gated staging release workflow. See [deployment-runbook.md](deployment-runbook.md) for service configuration and maintenance steps. Never store service credentials in Git.
