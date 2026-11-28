# Person 3 integration contract

Person 3 routes use the shared Prisma schema and auth middleware. Local demo mode and route tests use in-memory/mock data; deployable order persistence requires the PostgreSQL migration.

## Shared models

- `inventoryItem`: vendor-owned product, available quantity, category, condition, lifecycle state, purchase and expiry dates.
- `verificationRecord`: proof object key, current verification state, immutable rule result, reviewer and review timestamps.
- `listing`: vendor, inventory reference, title, description, INR price, available quantity, publication state and timestamp.
- `order`: buyer, vendor, idempotency key, state, INR total, reservation/fulfillment/cancellation timestamps.
- `orderItem`: listing, quantity, snapshotted unit price, product name and listing title.
- `stockMovement`: inventory/listing/order references, actor, movement type, quantity delta, reason and timestamp.
- `auditLog`: actor, action, entity reference, before/after JSON, request ID and timestamp. Do not store tokens, proof contents, or secrets.

Required role values remain `VENDOR`, `BUYER`, `ADMIN`. Verification includes `INVALIDATED`; order states are `PENDING`, `CONFIRMED`, `CANCELLED`, and `FULFILLED`; stock movement types are `RESERVED`, `RELEASED`, `FULFILLED`, and `ADJUSTED`.

## Order and stock behavior

- `inventoryItem.quantity` and `listing.quantity` represent available stock after reservations. Creating a listing allocates part of available inventory without changing the inventory quantity. The sum of listing quantities for an inventory item cannot exceed its current inventory quantity.
- Order creation requires `Idempotency-Key`, reads price and vendor from the database, snapshots product/listing details, and conditionally decrements listing and inventory quantities in one serializable transaction. Buyer/vendor IDs come from the listing and authenticated token, never the request body.
- Retrying the same key and payload returns the existing order. Reusing the key for a different listing or quantity returns `409`.
- Cancelling a pending or confirmed order restores listing and inventory quantities once and records `RELEASED`. Confirming and fulfilling are vendor-only transitions; fulfillment does not decrement stock a second time because reservation already removed the available quantity.
- A listing transitions to `SOLD` only after all its remaining reservations are fulfilled and no available stock remains. A pending reservation alone is not reported as recovered value or payment.
- Vendor metrics count only persisted `FULFILLED` orders and sum their stored totals.
- If inventory changes materially, Person 2's transaction invalidates current verification and unpublishes listings. Outstanding orders retain their stock reservation and can be cancelled or completed from their snapshots.

## API surface

- `/api/verification`: upload proof, submit verification, review, and authorized proof access.
- `/api/listings`: vendor listing management and public marketplace; `POST /:listingId/reserve` remains as a compatibility alias for real order creation.
- `/api/orders`: create/read orders, cancel, confirm, fulfill, and vendor fulfilled-order metrics.
- `/api/verification/admin/metrics`: admin-only persisted review, listing, order, and exception counts plus average completed review time.

## Proof retention and deployment

- A proof referenced by a verification record is retained with that record. Uploads left unreferenced for more than the configured `PROOF_ORPHAN_RETENTION_DAYS` (default 7) can be removed by the dry-run-first `npm run storage:cleanup-orphans` command.
- The frontend uses `VITE_API_BASE_URL` in deployed builds. Localhost fallback is enabled only in Vite development; a production build without an API URL reports a configuration error instead of calling localhost.
- Deployment environment variables, migration baseline, staging release workflow, smoke steps, and rollback procedure are maintained in [deployment-runbook.md](deployment-runbook.md).

The JWT middleware must set `req.user` to `{ id: UUID, role }` before these routers. All vendor, buyer, and reviewer identities are derived from that authenticated context.
