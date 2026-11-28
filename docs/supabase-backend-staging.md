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

The Supabase connector does not reveal the project's database password or backend secret API key. Obtain them from this project's Supabase dashboard and put them in a private host secret manager or local `code/backend/.env`, never in Git or chat. Set:

- `DATABASE_URL`: PostgreSQL URL for this project, using a runtime connection endpoint compatible with Prisma interactive transactions.
- `SUPABASE_URL=https://pdkurdhnggwbosnelqwb.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY`: backend-only secret key for private proof uploads and signed URLs.
- `JWT_SECRET`: independently generated random secret of at least 32 characters.
- `FRONTEND_ORIGIN`: exact HTTPS frontend origin.
- `NODE_ENV=production`, `JWT_EXPIRES_IN=1h`, and `SUPABASE_PROOF_BUCKET=verification-proofs`.

The existing migrations were applied through Supabase MCP, so the project has Supabase migration history but no Prisma `_prisma_migrations` history yet. **Before the first `npm run db:migrate` against this project**, baseline each already-applied migration with Prisma's `migrate resolve --applied` using this project's `DATABASE_URL`:

```powershell
cd code/backend
npx prisma migrate resolve --applied 20260908000000_init
npx prisma migrate resolve --applied 20261128000000_person2_order_audit
npx prisma migrate resolve --applied 20261128010000_foreign_key_indexes
npx prisma migrate resolve --applied 20261128020000_revoke_data_api_access
npx prisma migrate status
```

Then run `npm run db:generate`, `npm run db:migrate`, backend tests/typecheck/build, and `STAGING_INTEGRATION=1` integration tests against this dedicated project. Use a private admin account through `npm run db:provision-admin`; never run `db:seed` in production.

## Boundaries still to verify

The Express API is not deployed by this Supabase project. Its runtime database role, private Storage upload/signed URL flow, real staging integration tests, CORS/HTTPS, and admin provisioning require backend credentials and a hosting target. Production startup now checks both the database and private proof bucket before listening; `/api/ready` checks them while running.

The repository now includes a Render API Blueprint, Vercel SPA routing, and a gated staging release workflow. Follow [deployment-runbook.md](deployment-runbook.md) after the migration baseline is complete and hosting secrets are configured. These files prepare deployment but do not create services or supply credentials.
