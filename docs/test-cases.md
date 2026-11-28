# Deadstock Management System — Test Cases

**Project:** Deadstock Management System (UCS503P)  
**Prepared:** 28 November 2026  
**Scope:** Backend API, inventory lifecycle, verification, listings, order transactions, frontend inventory components, and PostgreSQL staging checks.

## Test status key

- **Automated pass:** covered by the checked-in unit/API test suite. The repository records 37 backend and 6 frontend tests passing on 28 November 2026.
- **Local PostgreSQL pass:** covered by the disposable PostgreSQL validation recorded in `person2-local-postgres-validation.md`.
- **Pending staging:** requires deployed credentials or a running hosted API/database; it has not been claimed as passed.

The tests below summarize the existing automated coverage and release checks. They do not imply that the hosted staging API has been deployed or exercised.

## Authentication and authorization

| ID | Scenario / input | Expected result | Status / evidence |
|---|---|---|---|
| AUTH-01 | Register with a valid vendor name, email, and strong password. | Account is created with VENDOR role and a signed token; password hash is not returned. | Automated pass — `app.test.ts` |
| AUTH-02 | Call a protected inventory route without a bearer token. | Request is rejected with HTTP 401. | Automated pass — `app.test.ts` |
| AUTH-03 | Register with ADMIN role or a weak password. | Self-service admin creation and invalid password are rejected. | Automated pass — `auth/routes.ts`, `env.test.ts` |
| AUTH-04 | Submit malformed or expired bearer token. | Request is rejected with HTTP 401. | Automated pass — `token.test.ts` |
| AUTH-05 | Attempt a vendor-only inventory action as ADMIN. | Request is rejected with HTTP 403. | Automated pass — `app.test.ts` |

## Inventory lifecycle and ownership

| ID | Scenario / input | Expected result | Status / evidence |
|---|---|---|---|
| INV-01 | Read fresh inventory below the aging threshold. | Status is ACTIVE. | Automated pass — `aging.test.ts` |
| INV-02 | Read inventory beyond the aging threshold but before the deadstock threshold. | Status is AGING. | Automated pass — `aging.test.ts` |
| INV-03 | Read inventory past the deadstock threshold or expiry date. | Status is DEADSTOCK_FLAGGED. | Automated pass — `aging.test.ts` |
| INV-04 | Vendor submits a forged lifecycle status or edits another vendor's item. | Validation rejects forged status; cross-vendor item is not exposed or changed. | Automated pass — `app.test.ts` |
| INV-05 | Change material inventory fields after verification/publication. | Verification is invalidated, published listing is unpublished, and an audit record is written transactionally. | Automated pass — `app.test.ts` |
| INV-06 | Request inventory with valid and out-of-range pagination. | Valid page is bounded and owner-filtered; invalid page size is rejected. | Automated pass — `app.test.ts` |

## Proof submission and verification review

| ID | Scenario / input | Expected result | Status / evidence |
|---|---|---|---|
| VER-01 | Submit complete eligible non-regulated inventory with valid proof. | Rule result passes and record becomes VERIFIED. | Automated pass — `verification-routes.test.ts` |
| VER-02 | Submit missing proof or invalid required information. | Submission is rejected; item cannot be published. | Automated pass — `rule-engine.test.ts`, `verification-routes.test.ts` |
| VER-03 | Submit a complete regulated-category item. | Record enters MANUAL_REVIEW and appears in the admin queue. | Automated pass — `verification-routes.test.ts` |
| VER-04 | Non-admin attempts review; admin approves/rejects with a reason. | Non-admin is denied; admin decision records reviewer, reason, and audit data. | Automated pass — `verification-routes.test.ts` |
| VER-05 | Authorized reviewer opens proof. | API returns a short-lived signed link for the private object. | Unit behavior covered; real Storage credentials and hosted access remain pending staging. |

## Listings and marketplace

| ID | Scenario / input | Expected result | Status / evidence |
|---|---|---|---|
| LIST-01 | Publish inventory without VERIFIED record. | Publish is rejected. | Automated pass — `verification-routes.test.ts`, `listing-policy.test.ts` |
| LIST-02 | Publish verified inventory with allocation within available quantity. | Listing is accepted and can appear in marketplace results. | Automated pass — `listing-policy.test.ts`, `verification-routes.test.ts` |
| LIST-03 | Allocate more than available inventory, or publish an empty/withdrawn listing. | Listing policy rejects the operation. | Automated pass — `listing-policy.test.ts` |
| LIST-04 | Browse marketplace with search/filter/page options. | Only eligible published listings are returned with bounded pagination. | Automated pass — `verification-routes.test.ts` |

## Order reservation, cancellation, and fulfillment

| ID | Scenario / input | Expected result | Status / evidence |
|---|---|---|---|
| ORD-01 | Place order without an idempotency key. | Request is rejected. | Automated pass — `orders-routes.test.ts` |
| ORD-02 | Reserve available listing stock with a valid key. | Server-derived price is used; listing and inventory quantities decrease in a transaction; order snapshot, stock movement, and audit row are recorded. | Automated pass — `orders-routes.test.ts` |
| ORD-03 | Retry same buyer, key, and payload. | Original order is returned and stock is not decremented again. | Automated pass — `orders-routes.test.ts` |
| ORD-04 | Reuse key with a different order payload. | Request is rejected with HTTP 409. | Automated pass — `orders-routes.test.ts` |
| ORD-05 | Race for the last available unit. | At most one reservation succeeds; losing request does not create an order or consume inventory. | Automated pass — conditional update test; concurrent PostgreSQL case also passed locally. |
| ORD-06 | Cancel eligible pending order, then repeat cancellation. | First cancellation restores listing and inventory once; retry does not restore twice. | Automated pass — `orders-routes.test.ts`; local PostgreSQL integration passed. |
| ORD-07 | Fulfill before vendor confirmation. | Fulfillment is denied until the order is confirmed. | Automated pass — `orders-routes.test.ts` |
| ORD-08 | Vendor confirms then fulfills order. | Order transitions to FULFILLED and one zero-delta fulfillment movement is recorded. | Automated pass — `orders-routes.test.ts`; local PostgreSQL integration passed. |
| ORD-09 | Request vendor metrics with pending and fulfilled orders. | Only persisted fulfilled orders and their revenue are counted. | Automated pass — `orders-routes.test.ts` |
| ORD-10 | Read order using a second database client and after database restart. | Committed order remains persisted. | Local PostgreSQL pass — `person2-local-postgres-validation.md`; hosted persistence pending. |

## Storage, database security, and release checks

| ID | Scenario / input | Expected result | Status / evidence |
|---|---|---|---|
| SEC-01 | Upload JPEG, PNG, or PDF with matching file signature and size within limit. | File passes signature/type/size validation. | Automated pass — `storage.test.ts` |
| SEC-02 | Upload MIME/signature mismatch, empty file, or file over 5 MiB. | Upload is rejected. | Automated pass — `storage.test.ts` |
| SEC-03 | Check application tables for row-level security. | All eight application tables have RLS enabled; public `anon` and `authenticated` roles have no direct table privileges. | Supabase schema/privilege inspection completed; direct runtime API role test pending. |
| SEC-04 | Start production API with missing database or proof-storage configuration. | Startup fails before listening; readiness returns unavailable if a dependency is down. | Code path implemented; deployment check pending. |
| SEC-05 | Connect production API to private Storage and exercise upload, signed viewing, and unauthorized access. | Authorized proof flow works; private objects remain inaccessible to unauthorized users. | Pending staging — requires service key and deployed API. |
| SEC-06 | Run `prisma migrate status` and gated integration suite on hosted staging. | All migrations are applied; transaction, concurrency, RLS, and persistence checks pass with the configured runtime role. | Pending staging — credentials and Render service not configured. |
| SEC-07 | Restore database backup into a recoverable environment. | Schema and application records are restored and API can read them. | Pending — backup policy and restore rehearsal not configured. |

## Frontend component checks

| ID | Scenario / input | Expected result | Status / evidence |
|---|---|---|---|
| UI-01 | Render each inventory status. | Correct user-facing status label and visual tone are shown. | Automated pass — `status.test.ts` |
| UI-02 | Render inventory rows and an empty inventory list. | Rows display status badges; empty state is shown when there are no items. | Automated pass — `InventoryTable.test.tsx` |
| UI-03 | Render submitted inventory and invoke delete action. | Delete is disabled for submitted items; allowed delete calls handler with item ID. | Automated pass — `InventoryTable.test.tsx` |

## Execution summary

- Repository-recorded automated results: **37 backend tests and 6 frontend tests passed** on 28 November 2026.
- Disposable PostgreSQL results: migrations, two gated integration tests, RLS checks, concurrency/idempotency, cancellation/restock, fulfillment, metrics, and persistence checks were reported passing locally.
- Hosted staging acceptance, real proof upload/review, production-role access, backup/restore, and live deployment remain **pending**. Do not present those cases as passed until executed and recorded.
