# Order schema handoff for Person 3

Person 2 added a Prisma migration for `order`, `orderItem`, `stockMovement`, and `auditLog`. Person 3 owns the order routes and must review this contract before writing commerce transactions.

- `order` stores server-derived buyer and vendor UUIDs, `PENDING | CONFIRMED | CANCELLED | FULFILLED`, INR currency, Decimal total, timestamps, and a unique `(buyer_id, idempotency_key)` pair. Never accept buyer/vendor IDs, price, or total from the client.
- `orderItem` stores listing ID, positive quantity, Decimal unit price, and immutable product/listing title snapshots. Snapshot from the database at purchase time.
- `stockMovement` records reserve/release/fulfil/adjustment and quantity delta. Use one transaction with order creation and stock reservation. Record cancellation release only once.
- `auditLog` stores actor, action, entity reference, before/after JSON, optional request ID, and timestamp. Do not store tokens, proof contents, or secrets.
- A single order can have multiple items, but the initial API may create one item per order. Require a client idempotency key; retry with the same buyer/key must return the prior order, and a changed payload under the same key must be rejected.
- Define reservation as a conditional decrement of available stock within a transaction. Recheck listing status, current verification, expiry, and quantity before the decrement. No separate interest-only response may claim stock was reserved.

Inventory material edits move `VERIFIED` records to `INVALIDATED`, move published listings to `DRAFT`, and write an audit row in one Prisma transaction. The original rule result remains in the verification record. Person 3 should include listing/order reservation checks when updating listing quantities and use current status rather than any historical verified record.

## Review after Person 3's order implementation (2026-11-28)

The stock meaning in `person3-integration-contract.md` is approved for the current one-item order flow: `inventoryItem.quantity` is total available stock, while each `listing.quantity` is the portion currently available through that listing. Creating or pausing a listing changes allocation without changing total inventory availability. Reservation conditionally decrements both available counts in one serializable transaction. Cancellation restores both once. Fulfillment records a `FULFILLED` movement with delta `0`, because physical availability was already reduced at reservation. Recovered value sums only fulfilled order totals.

The local route review found matching conditional stock updates, idempotency checks, price snapshots, and state guards. Backend tests, typecheck, and build pass, but mocked route tests do not establish database concurrency behavior. Before staging release, apply the checked-in migration to a dedicated Deadstock PostgreSQL database and verify:

1. The runtime database role can read/write all app tables after RLS is enabled, while `anon` and `authenticated` Data API roles cannot read app rows.
2. Two simultaneous buyers competing for the last unit produce exactly one order and no negative inventory or listing quantity.
3. A repeated idempotency key with the same payload returns one order; a changed payload returns `409`.
4. Cancellation restores both quantities exactly once, including after a listing is paused; fulfillment leaves quantities unchanged and increases recovered value exactly once.
5. Inventory edits concurrent with reservations either serialize correctly or return a conflict, and material edits invalidate verification and unpublish listings.
6. Restarting the API preserves users, inventory, proofs, listings, orders, movements, and audit records.

The connected Supabase project visible during this review contains unrelated application tables. It was not changed; no Deadstock managed staging database was supplied. A disposable local PostgreSQL 17 database was used instead; see `person2-local-postgres-validation.md` for results.

The gated `code/backend/staging.integration.test.ts` test creates disposable fixture accounts in the configured database, checks RLS flags and simulated Data API roles when available, races two buyers for the last unit, checks idempotency, cancellation, fulfillment, metrics, and reads the saved order through a second Prisma connection. It is skipped by ordinary `npm test`. Run it only against a dedicated Deadstock staging database after applying migrations, with `DATABASE_URL` set and `STAGING_INTEGRATION=1`; it deletes its own fixtures afterward. A separate server restart check was performed locally.
