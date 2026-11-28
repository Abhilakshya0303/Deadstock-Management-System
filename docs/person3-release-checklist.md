# Person 3 release checklist

## Implemented

- Private verification proof uploads validate JPEG, PNG, and PDF signatures, use private Supabase object keys, and expose short-lived signed links only to authorized users.
- Verification submissions save versioned rule results. Admin approval or rejection records a reason and audit event; rejected inventory returns to the vendor queue.
- Vendors can create, edit, pause, publish, and withdraw listings. Listing allocations are checked against available inventory; material inventory edits invalidate verification and unpublish listings.
- The marketplace filters and pages verified, published, unexpired, in-stock listings.
- Buyer orders use idempotency keys and server-derived prices and identities. Reservation, order snapshots, stock movement, and audit data are committed in a serializable transaction.
- Buyers and vendors can cancel eligible orders, restoring stock once. Vendors can confirm and fulfill; fulfilled-order metrics count persisted fulfilled orders only.
- React screens cover marketplace ordering, vendor listing management, admin verification review, and order handling. Buyers are told that orders reserve stock and payment is not collected in this prototype.
- Person 2's gated PostgreSQL integration test covers migration-backed stock concurrency, idempotency, cancellation, fulfillment, metrics, RLS flags, and persistence through a second connection.

## Validation completed

- Person 2 reports both Prisma migrations applied to a disposable local PostgreSQL 17 database; the gated integration test passed there, including a restart persistence check. See [person2-local-postgres-validation.md](person2-local-postgres-validation.md).
- Person 2 reviewed and approved the Person 3 stock semantics. `inventoryItem.quantity` is total available stock; each listing quantity is its allocated available portion. Reservation decrements both, cancellation restores both once, and fulfillment records a zero-delta `FULFILLED` movement.
- In this workspace, 37 backend tests and all 6 frontend tests passed; backend and frontend typechecks and production builds passed. The gated PostgreSQL integration test was skipped because no database is available here; Person 2 reports it passed against their disposable local PostgreSQL instance.

## Remaining before deployment

1. **Person 2:** Apply migrations and repeat RLS, runtime-role, concurrency, and persistence checks against the actual dedicated Deadstock staging database. The disposable local PostgreSQL results do not validate a hosted project or its credentials.
2. **Person 2 + Person 3:** Agree and document the production order/payment policy. No payment gateway is implemented; the prototype currently states that payment is not collected.
3. **Person 3 / deployment owner:** Configure a private `verification-proofs` Supabase bucket, production storage secrets, `VITE_API_BASE_URL`, and API `FRONTEND_ORIGIN`; verify the hosted proof access path.
4. **Person 3 + Person 2:** Run the gated integration test and full release checks on staging, including role authorization, proof review, listing edits, cancellation after pause/withdrawal, and stock concurrency.
5. **Project team:** Select API and database hosts, deploy to staging, confirm backups and rollback procedures, and record the deployed revision before production release.

## Deployment boundary

The repository contains a prototype and a GitHub Pages project site. Pages serves static files; it does not deploy the Express API or provision PostgreSQL/Supabase. No managed Deadstock staging or production services are configured here.
