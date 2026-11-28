# Staging deployment runbook

This repository deploys the React app to Vercel, the Express API to Render, and uses the dedicated Supabase project for PostgreSQL and private proof storage. No payment flow is included. GitHub Pages remains the static project documentation site.

## One-time setup

### 1. Baseline the Supabase migrations in Prisma

Person 2 applied the current SQL through Supabase, so the database has no matching Prisma migration history yet. From `code/backend`, use the dedicated staging `DATABASE_URL` privately and run these once:

```powershell
npx prisma migrate resolve --applied 20260908000000_init
npx prisma migrate resolve --applied 20261128000000_person2_order_audit
npx prisma migrate resolve --applied 20261128010000_foreign_key_indexes
npx prisma migrate resolve --applied 20261128020000_revoke_data_api_access
npx prisma migrate status
```

Do not run `db:migrate` until `migrate status` recognizes those four migrations as applied. Future migrations are applied by the gated GitHub release workflow.

### 2. Create the Vercel frontend project

Import the GitHub repository into Vercel with project root `code/frontend`. Create the project to reserve its stable HTTPS origin. `VITE_API_BASE_URL` can be added after the Render API URL is known. The included `vercel.json` routes client-side paths to the React entry point.

### 3. Create the Render API service

Create a Render Blueprint from the repository's `render.yaml`. The service uses `code/backend` as its root and deploys only when the release workflow calls its deploy hook.

Supply the prompted values through Render's secret/environment settings:

- `DATABASE_URL`: Supabase PostgreSQL connection URL that supports Prisma interactive transactions.
- `FRONTEND_ORIGIN`: exact deployed Vercel origin, including `https://` and no path.
- `SUPABASE_SERVICE_ROLE_KEY`: private backend-only key for proof storage.

Render generates `JWT_SECRET`. The Supabase project URL and private bucket name are set in `render.yaml`. Never put database or service-role keys in Git, Vercel, or browser code.

After Render creates the API URL, set Vercel's `VITE_API_BASE_URL` to that URL without a trailing slash, then redeploy the frontend.

### 4. Configure the GitHub staging environment

Create a GitHub Environment named `staging` and add:

- Secret `STAGING_DATABASE_URL`: the same dedicated database URL used by the API.
- Secret `RENDER_DEPLOY_HOOK_URL`: the Render deploy hook for `deadstock-api-staging`.
- Variable `STAGING_API_BASE_URL`: the Render service URL.

Restrict the environment to trusted maintainers and require review if the team has configured environment reviewers. Do not add the service-role key to GitHub Actions; only Render needs it.

## Releasing to staging

1. Confirm `main` CI is green and the migration history has been baselined.
2. In GitHub Actions, run **Release staging** from `main` and enter `RELEASE_STAGING`.
3. The workflow runs backend tests/typecheck/build, applies pending Prisma migrations, runs the gated PostgreSQL integration test, triggers the Render deploy, and waits for `/api/ready`.
4. Vercel deploys the frontend from `main` when the Vercel Git integration is enabled. Verify its environment contains the Render API URL.
5. Confirm `https://<render-host>/api/health` and `/api/ready` return success. Readiness requires both PostgreSQL and the private proof bucket.

## Manual smoke test

Use separate vendor, admin, and buyer accounts on staging:

1. Vendor creates aged, eligible inventory, uploads a real proof file, and submits it.
2. Admin opens the verification queue, views the proof, and records an approval or rejection reason. Test a regulated item through manual review.
3. Vendor publishes only verified, eligible stock. Confirm it appears in the marketplace and expired or unverified stock does not.
4. Buyer reserves part of the quantity. Confirm both inventory and listing availability decrease and an order is visible after refresh/sign-in.
5. Cancel one order and confirm both quantities restore once. On another order, vendor confirms and fulfills; confirm quantities do not decrement again and fulfilled-only metrics update once.
6. Confirm an unauthorized account cannot see private proof or mutate another user's inventory/order. Restart/redeploy the API and confirm records remain.

The order/reservation flow does not collect payment.

### Proof retention and orphan cleanup

Proof files referenced by verification records are retained with those records. Unreferenced uploads older than `PROOF_ORPHAN_RETENTION_DAYS` (default 7) are eligible for cleanup. The script is dry-run by default and scopes candidates to UUID inventory folders. Review the reported count, then explicitly apply with `npm run storage:cleanup-orphans -- --apply` from `code/backend`. Schedule this command as a restricted maintenance task only after the staging dry run; it requires the backend-only Supabase service key and the database URL.

## Rollback

- **Frontend:** promote the last known-good Vercel deployment.
- **API:** use Render's deployment history to redeploy the last known-good API revision.
- **Database:** do not automatically reverse a migration. Prefer a forward corrective migration. Restore a Supabase backup only under the project owner's restore procedure, after confirming the restore point and accepted data loss with the team.
- After rollback, verify `/api/ready`, login, proof access, and a reservation/cancellation smoke test. Record the revision and outcome.

## Current boundary

The checked-in configuration prepares the release path; it does not create hosting accounts, supply secrets, baseline the remote Prisma history, or deploy services. Those actions require the project owner's Render, Vercel, GitHub Environment, and Supabase access.
