# Weekly Progress Journal — Farhan Kansal (Roll No: 1024030451)

**Project Name:** Deadstock Management System (Verified Retail Deadstock Marketplace)
**Role:** Person 3 — Verification, Marketplace & Order Workflow Lead (also Diagram & Modeling Lead: Use Case Diagram, DFD)

---

## Week 1 (Aug 3 - Aug 9): Project Selection
- Participated in group brainstorming with Aryan Gupta and Abhilakshya Puri for project selection.
- Helped settle on the problem statement: an estimated 20-30% of retail inventory value sits idle as slow-moving/dead stock annually, and a verified marketplace (list → verify → publish → purchase) could recover it.

## Week 2 (Aug 10 - Aug 16): Workflow Study
- Studied the list → verify → publish → purchase workflow from the report draft to prepare for diagram modeling.

## Week 3 (Aug 17 - Aug 23): Diagram Planning
- Planned the diagram set needed for the report: a Use Case Diagram covering inventory logging, aging alerts, verification submission, regulated-item escalation, marketplace browsing, and purchase/rating flows, plus a two-level Data Flow Diagram.

## Week 4 (Aug 24 - Aug 30): First-Draft Diagrams
- Built and uploaded the first drafts of the Use Case Diagram and the Data Flow Diagram (Level 0 context diagram + Level 1 breakdown) to the `diagrams/` folder.

## Week 5 (Aug 31 - Sep 6): Diagram Revisions
- Revised the diagrams after team review: replaced the first-draft Use Case Diagram and DFD image with corrected versions, making sure the regulated-item Compliance Review path stays a distinct `<<extend>>` use case and a separate DFD process (4.0) rather than merging with the auto-pass path for non-regulated items.
- Removed the outdated diagram files once the corrected versions were confirmed.

## Week 6 (Sep 7 - Sep 13): Verification, Admin Review & Marketplace Prototype (Person 3)
- Took ownership of the Person 3 prototype module: verification proof submission, deterministic rule checks, compliance/manual review, verified-only listing publication, and marketplace browsing.
- Implemented the verification rule engine to return `PASS`, `REJECT`, or `MANUAL_REVIEW`, including proof, required-field, quantity, deadstock-eligibility, and regulated-category checks.
- Added vendor proof-upload and verification-submission APIs, an admin queue with approve/reject decisions, and the server-side rule that prevents publication until a verification record is `VERIFIED`.
- Built the Person 3 Admin Review and Buyer Marketplace React/Tailwind screens, plus API adapters ready to connect to the shared frontend.
- Added Person 3 Postman requests, GitHub Actions CI coverage, API/unit tests, and seed data for a verified marketplace listing and a regulated item awaiting admin review.
- Integrated the module against the shared Prisma, JWT, inventory, and aging contract after the backend foundation was completed; the combined test suite passed 18 tests.

## Week 7 (Sep 14 - Sep 20): Order Workflow Contract & Integration Planning (Person 3)
- Sep 14, 09:00 - Reviewed the order, inventory, and verification contracts with Person 2; agreed on total inventory stock, listing allocation, and reserve/cancel/fulfill transitions. (45 min)
- Sep 16, 10:00 - Mapped proof upload, verification review, listing lifecycle, and order endpoints to the shared frontend/API contract. (1 hr 30 min)
- Sep 19, 13:00 - Outlined the integration scenarios for concurrent reservations, idempotent retries, cancellation/restock, fulfillment, and metrics. (1 hr)

## Week 8 (Sep 21 - Sep 27): Verification & Proof Workflow
- Sep 22, 09:30 - Implemented proof file signature checks and server-side upload validation for supported image and PDF formats. (1 hr 30 min)
- Sep 25, 10:30 - Added versioned rule results and review audit events for administrator approval and rejection. (1 hr 30 min)

## Week 9 (Sep 28 - Oct 4): Private Proof Access
- Sep 29, 10:00 - Integrated private Supabase object paths and authorization checks for proof access. (1 hr 30 min)
- Oct 2, 13:00 - Added short-lived signed links and reviewed the proof storage behavior for the API flow. (1 hr)

## Week 10 (Oct 5 - Oct 11): Listing Lifecycle
- Oct 6, 09:30 - Implemented vendor listing create, edit, pause, publish, and withdraw behavior with allocation checks. (2 hr)
- Oct 9, 11:00 - Added marketplace filters and pagination for verified, published, unexpired, in-stock listings. (1 hr 30 min)

## Week 11 (Oct 12 - Oct 18): Inventory & Listing Consistency
- Oct 13, 10:00 - Connected material inventory edits to verification invalidation and listing unpublishing. (1 hr 30 min)
- Oct 16, 14:00 - Reviewed listing quantity updates against reserved stock and recorded edge cases for integration tests. (1 hr)

## Week 12 (Oct 19 - Oct 25): Order Reservation
- Oct 20, 09:30 - Implemented idempotency-key handling and server-derived order prices and buyer/vendor identities. (1 hr 30 min)
- Oct 23, 13:00 - Added serializable order reservation transactions with stock movement and audit records. (2 hr)

## Week 13 (Oct 26 - Nov 1): Cancellation & Fulfillment
- Oct 27, 10:00 - Implemented eligible buyer/vendor cancellation with exactly-once stock restoration. (1 hr 30 min)
- Oct 30, 11:00 - Added vendor confirmation and fulfillment transitions, plus metrics based on persisted fulfilled orders. (1 hr 30 min)

## Week 14 (Nov 2 - Nov 8): Frontend Marketplace Integration
- Nov 3, 09:30 - Connected marketplace ordering and listing management screens to the backend API contracts. (1 hr 30 min)
- Nov 6, 13:30 - Integrated admin verification review and order handling screens; clarified in the UI that payment is not collected. (1 hr)

## Week 15 (Nov 9 - Nov 15): Transaction & Authorization Review
- Nov 10, 10:00 - Reviewed access control for vendor, buyer, and admin order and verification actions. (1 hr)
- Nov 13, 11:00 - Reviewed order transaction boundaries, stock movement records, and cancellation idempotency with Person 2. (1 hr)

## Week 16 (Nov 16 - Nov 22): Staging Test Preparation
- Nov 17, 09:30 - Prepared the gated PostgreSQL integration scenarios for competing last-unit reservations, replay, restock, fulfillment, metrics, and persistence. (1 hr 30 min)
- Nov 20, 13:00 - Reviewed the staging release checklist and listed hosted proof-flow and frontend/API checks still required. (1 hr)

## Week 17 (Nov 23 - Nov 29): Release Handoff & Validation
- Nov 24, 10:00 - Reviewed marketplace, vendor listing, admin review, and order screens against the staging workflow. (1 hr)
- Nov 26, 13:00 - Checked local test and build results: 37 backend and 6 frontend tests passed, with typechecks and builds passing. The hosted integration test remains pending. (1 hr)
- Nov 28, 09:00 - Confirmed the Person 2 staging database and private proof bucket are ready for API integration; updated the release handoff on `feature/supabase-backend-staging`. (45 min)
- Nov 29 status update: the later release handoff completed frontend/API configuration and recorded live checks for proof upload, regulated-item manual review and approval, verified marketplace publication, buyer reservation, and vendor confirmation/fulfillment. Automated backend and frontend suites were recorded passing (37 backend, 6 frontend). Production cancellation/restock and metrics were not manually repeated; backup/restore rehearsal and review of the cleanup dry run/schedule remain outstanding.
