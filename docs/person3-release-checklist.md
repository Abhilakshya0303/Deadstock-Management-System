# Person 3 release checklist

## Implemented in this prototype

- Private proof uploads accept JPEG, PNG, and PDF up to 5 MiB, verify file signatures, use random private Supabase object keys, require the stored object to exist before verification submission, and return short-lived signed links only to authorized users.
- Verification submissions persist versioned rule results and use serializable transactions. Admin decisions require a reason, conditionally transition once, write an audit record, and return rejected inventory to the vendor's deadstock queue.
- Vendors can create, edit, pause, publish, and withdraw verified listings. Available inventory allocation is checked across listings. Material inventory edits invalidate verification and unpublish listings.
- Marketplace supports search, category, condition, price bounds, sorting, and pagination; it filters out expired, unverified, unpublished, and zero-stock listings.
- Buyer orders require an idempotency key. Price and party IDs are server-derived; stock decrements, order snapshots, stock movement, and audit data are written in a serializable Prisma transaction. Concurrent stock changes fail with a conflict rather than overselling.
- Buyers and vendors can cancel eligible orders; cancellation restores stock exactly once. Vendors confirm and fulfill orders. Fulfilled-order metrics derive only from persisted `FULFILLED` orders.
- The React UI includes buyer ordering, vendor listing management, and order handling. Postman examples and backend/frontend CI cover the updated API surface.

## Still required before a deployable release

1. **Person 2 staging handoff:** Merge the schema/migration commit to the shared `main` branch and apply migrations to a dedicated staging PostgreSQL database. Verify database ownership/RLS behavior and serializable transaction support with the actual runtime database role. No staging database is configured here, so migration and restart-persistence checks are still open.
2. **Contract review:** Person 2 should confirm the quantity semantics in [person3-integration-contract.md](person3-integration-contract.md): listing and inventory quantity are available stock, reservation decrements both, cancellation restores both, fulfillment does not decrement twice. Confirm the `FULFILLED` movement uses delta `0` because stock was removed at reservation. Keep the database migration aligned with that meaning.
3. **Payment policy:** No payment processing or payment credentials are implemented. Confirm whether production orders are handled off-platform/pay-on-delivery and make the order UI and terms clear that an order is not a payment receipt.
4. **Storage setup:** Create a private Supabase bucket named `verification-proofs` (or set `SUPABASE_PROOF_BUCKET`), configure backend secrets from `code/backend/.env.example`, and verify public bucket access is disabled. Production proof uploads fail closed without storage credentials.
5. **Frontend configuration:** Set `VITE_API_BASE_URL` to the deployed API URL and configure `FRONTEND_ORIGIN` on the API host.
6. **Release checks:** With staging services configured, run backend tests/typecheck/build and frontend tests/typecheck/build. Exercise proof rejection cases, role authorization, verification review, stock concurrency, idempotency replay/mismatch, listing management, order cancel/fulfill, and fulfilled-only metrics against PostgreSQL.
7. **Deployment and rollback:** Choose API/database hosting targets, provide secrets through the host's secret manager, deploy to staging first, and record the successful revision. For rollback, redeploy the previous application revision. Do not roll back a schema migration without a reviewed restore plan.

## Current boundary

The repository contains a prototype implementation and a GitHub Pages project site. GitHub Pages serves static files; it does not deploy the Express API or provision PostgreSQL/Supabase. No production API host or credentials are configured here, so this checklist does not claim that the backend is deployed.
