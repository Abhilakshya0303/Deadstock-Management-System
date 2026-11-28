# Person 2 local PostgreSQL validation — 2026-11-28

This validation used a disposable PostgreSQL 17.12 server on `127.0.0.1:55432`, outside the Git repository. Its Windows ZIP was obtained from the [EDB PostgreSQL binaries page](https://www.enterprisedb.com/download-postgresql-binaries) and matched EDB's published SHA-256 checksum `520c8c6f19abb3b31fa83ec5e486e2f769eedd7593d94e60a7cda8a5bfb4df91`. No connected Supabase project was changed.

## Results

- `npm run db:migrate` on a fresh `deadstock_test` database: **passed**. Both `20260908000000_init` and `20261128000000_person2_order_audit` applied.
- `STAGING_INTEGRATION=1` with the local database and `npm test -- staging.integration.test.ts`: **2 passed**. The test raced two buyers for one unit, checked idempotency replay, one-time cancellation/restock, vendor confirmation and fulfillment, fulfilled-only INR metrics, and a persisted read through a second Prisma connection.
- RLS: **passed locally**. All eight application tables had RLS enabled. After granting SELECT on `users` to simulated `anon` and `authenticated` roles, both roles saw zero rows.
- Database restart: **passed**. A test user inserted before stopping PostgreSQL was still present after restart; the test user was then deleted.
- Backend: **37 ordinary tests passed**, typecheck passed, build passed. Frontend: **6 tests passed**, typecheck passed, build passed.

The integration fixture creates unique test users and removes its users, inventory, verification, listing, order, movement, and audit records. It is gated by `STAGING_INTEGRATION=1` and a `DATABASE_URL`; normal `npm test` skips it.

## Deployment boundary

These checks validate the schema and order transaction behavior against real local PostgreSQL. They do not prove the credentials, RLS grants, storage permissions, backup policy, or availability of a future Supabase/managed staging project. Repeat migration and role checks with that project's actual runtime role before a production release. The unrelated connected Supabase project was left untouched.
