# Order schema handoff for Person 3

Person 2 added a Prisma migration for `order`, `orderItem`, `stockMovement`, and `auditLog`. Person 3 owns the order routes and must review this contract before writing commerce transactions.

- `order` stores server-derived buyer and vendor UUIDs, `PENDING | CONFIRMED | CANCELLED | FULFILLED`, INR currency, Decimal total, timestamps, and a unique `(buyer_id, idempotency_key)` pair. Never accept buyer/vendor IDs, price, or total from the client.
- `orderItem` stores listing ID, positive quantity, Decimal unit price, and immutable product/listing title snapshots. Snapshot from the database at purchase time.
- `stockMovement` records reserve/release/fulfil/adjustment and quantity delta. Use one transaction with order creation and stock reservation. Record cancellation release only once.
- `auditLog` stores actor, action, entity reference, before/after JSON, optional request ID, and timestamp. Do not store tokens, proof contents, or secrets.
- A single order can have multiple items, but the initial API may create one item per order. Require a client idempotency key; retry with the same buyer/key must return the prior order, and a changed payload under the same key must be rejected.
- Define reservation as a conditional decrement of available stock within a transaction. Recheck listing status, current verification, expiry, and quantity before the decrement. No separate interest-only response may claim stock was reserved.

Inventory material edits move `VERIFIED` records to `INVALIDATED`, move published listings to `DRAFT`, and write an audit row in one Prisma transaction. The original rule result remains in the verification record. Person 3 should include listing/order reservation checks when updating listing quantities and use current status rather than any historical verified record.
