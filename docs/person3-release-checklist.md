# Person 3 release checklist

## Implemented in this prototype

- Vendor proof upload accepts JPEG, PNG, and PDF up to 5 MiB, checks the file signature against its MIME type, and stores production files under random keys in a private Supabase bucket.
- Verification submissions reference an uploaded object key, persist versioned rule results, reject a second active submission when one is already present, and run the record and inventory status changes in a Prisma transaction. A database uniqueness/locking rule is still needed to close the simultaneous-request race before production.
- Admin review requires a reason and uses a conditional status transition so a second decision cannot overwrite the first. Proof access is restricted to an administrator or the inventory's vendor and uses a five-minute signed URL.
- Vendors can create, view, edit, and pause listings. Publishing checks ownership, verification, quantity, and expiry. Marketplace supports search, category, condition, price bounds, sorting, and pagination; results and details require current verification and unexpired inventory.
- The Postman collection shows the current proof-key and review-reason contract. CI runs backend typecheck, tests, and build.

## Still required before a deployable release

1. **Orders and reservations:** The shared Prisma schema currently has no order, reservation, or fulfillment models. The existing reserve route is explicitly interest-only and must not be presented as a purchase. Person 2 owns the shared schema and migrations in the build instructions, so agree on the order model and transaction/stock contract with Person 2 before implementing durable checkout, cancellation/restock, fulfillment, or fulfilled-order metrics. Payment is out of scope for this prototype; use off-platform pay-on-delivery if the team approves that operating choice, and do not collect payment credentials.
2. **Integration:** Confirm Person 2's final schema/migrations and auth middleware, apply migrations to a staging database, regenerate Prisma, then run backend CI and exercise the Postman collection using vendor/admin/buyer accounts.
3. **Storage setup:** Create a private Supabase bucket named `verification-proofs` (or set `SUPABASE_PROOF_BUCKET`), configure backend secrets from `code/backend/.env.example`, and verify that public bucket access is disabled. Production startup must have Supabase URL and service-role key configured; proof uploads fail closed without them.
4. **Frontend configuration:** Set `VITE_API_BASE_URL` to the deployed API URL and configure the API's allowed frontend origin. The current local CORS allowlist only permits localhost origins; production origin support must be configured before hosting the frontend separately.
5. **Release checks:** Run backend typecheck, tests, build, frontend typecheck/build; verify health, authentication, file rejection cases (oversize, wrong MIME/signature), authorization, verification review, listing publish/pause/filter/detail, and expiry behavior in staging. Confirm database backups and storage retention before launch.
6. **Deployment and rollback:** Choose the API and database hosting targets, provide their secrets through the host's secret manager, deploy to staging first, and record the successful build/revision. For rollback, redeploy the previous application revision. Do not roll back a schema migration unless its migration has a reviewed down/restore plan; restore the database backup if data repair is needed.

## Current boundary

This repository contains the prototype implementation and a GitHub Pages project site. GitHub Pages serves static files; it does not deploy the Express API or provision PostgreSQL/Supabase. No production API host or credentials are configured here, so this checklist does not claim a deployable backend is live.
