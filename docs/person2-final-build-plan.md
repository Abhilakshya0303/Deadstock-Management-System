# Person 2 backend, database, and security work plan

## Current implementation

The Express API has register/login/me, role middleware, vendor inventory CRUD, ageing calculations, Zod validation, a Prisma schema and initial migration, demo seed, and route/unit tests. Verification and listing routes use the shared inventory and auth contracts. The database adapter falls back to memory when `DATABASE_URL` is absent.

## Ordered work

1. **Production foundation (implemented locally).** Production requires database, strong token secret, HTTPS frontend origin, and storage settings. Startup connects to PostgreSQL before listening, `/api/ready` checks it, and demo fallback/seeding are disabled in production. Live deployment checks remain open.
2. **Auth hardening (implemented, review pending).** Maintained JWT signing, email normalization, stronger registration passwords, and request throttling are in place. Coordinate browser token storage with Person 1 and provision admin privately.
3. **Inventory integrity (implemented, integration review pending).** Material edits after verification invalidate approval and unpublish listings in a Prisma transaction with an audit row. Review this contract with Person 3's listing/order changes, especially reserved stock.
4. **Persistent schema and API contract (migration drafted).** Order, order item, movement, and audit models with Decimal prices and idempotency uniqueness are documented in `person2-order-schema-contract.md`. Optional inventory pagination uses `GET /api/inventory?page=1&pageSize=25`, keeps `data` as an array, and adds `meta`; unpaginated calls keep the existing shape. Person 3 must review transaction and order state semantics before API implementation.
5. **Release verification.** Validate clean migrations and persistence on an actual PostgreSQL test instance; run backend tests, typecheck, and build. Review Supabase exposed-schema RLS and private storage permissions with Person 3. Record the handoff in a PR with actual results.

## Dependencies and boundaries

Person 3 owns verification, listings, order route behavior, proof storage, and release integration. Person 2 owns shared Prisma changes but must agree on order states, transaction boundaries, stock ownership, and API DTOs with Person 3 before migration. Person 1 owns frontend session and inventory UX. Production environment requires `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_ORIGIN`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`; the service key stays backend-only.

## Completion evidence still needed

No persistent PostgreSQL instance or Supabase project is configured in this checkout. Migration, restart persistence, storage, and deployed HTTPS acceptance checks remain unverified until services are available.

The connected Supabase project visible in this session has unrelated `menu`, `orders`, and `staff` tables, so it was not changed. The local Prisma migration is not applied to any remote database.

The migration enables RLS without public policies on all application tables in the exposed `public` schema. The Express backend must connect with a database role that owns the tables or otherwise has the required database privileges; verify this on staging before deploying.

For an admin account, set `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_NAME`, and a strong `ADMIN_PASSWORD` in a private environment, then run `npm run db:provision-admin`. Public registration accepts only buyer and vendor roles. Do not run `db:seed` in production.

## Local verification on 2026-11-28

- `npm run db:generate`: passed with Prisma Client 6.19.3.
- `npm test`: 26 tests passed.
- `npm run typecheck` and `npm run build`: passed.
- `npx prisma validate`: passed with a local placeholder `DATABASE_URL` used only for schema validation.
- `git diff --check`: passed.
- `npm audit` after compatible updates: four high advisories remain in Prisma CLI's development dependency chain. `npm ls prisma --omit=dev --depth=0` shows Prisma CLI is absent from the production dependency tree. Review again when upgrading Prisma across the project.

No migration was executed and no persistence or restart claim is made. A correct Deadstock staging PostgreSQL database is needed to run `npm run db:migrate`, verify RLS and permissions, and exercise the full API against persistent data. The connected Supabase project belongs to a different application and was not changed.
