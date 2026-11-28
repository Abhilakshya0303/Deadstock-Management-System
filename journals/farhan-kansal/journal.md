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

## Week 7 (Nov 23 - Nov 29): Order Workflow, Integration & Release Handoff (Person 3)
- Nov 28, 09:00 - Reviewed the order, inventory, and verification contracts with Person 2; aligned on inventory total stock versus listing allocated stock and the reserve, cancel, and fulfill transitions. (45 min)
- Nov 28, 09:45 - Completed the proof workflow integration: file-signature validation, private Supabase object paths, versioned rule results, approval/rejection audit events, and authorized short-lived proof links. (1 hr 30 min)
- Nov 28, 11:15 - Completed verified listing lifecycle and marketplace behavior, including available-stock checks, filters, pagination, and invalidation after material inventory edits. (1 hr 15 min)
- Nov 28, 12:30 - Completed idempotent order reservation and serializable transaction handling for order snapshots, stock movements, and audit records; implemented single-restoration cancellation, vendor confirmation/fulfillment, and persisted metrics. (2 hr)
- Nov 28, 14:30 - Reviewed the marketplace, vendor listing, admin review, and order screens; confirmed the prototype communicates that it does not collect payment. (45 min)
- Nov 28, 15:15 - Added and reviewed the gated PostgreSQL integration scenario for competing last-unit reservations, replay, cancellation/restock, fulfillment, metrics, RLS, and second-connection persistence. Local workspace verification showed 37 backend and 6 frontend tests passing; hosted end-to-end checks remain pending. (1 hr 15 min)
- Nov 28, 16:30 - Updated the release handoff and pushed the work on `feature/supabase-backend-staging`. (30 min)
- Remaining before release: configure the frontend URL and API origin/secrets after Render is available; run the full hosted reservation and proof upload/review flow; exercise listings, cancellation/restock, fulfillment, and metrics; review the proof cleanup dry run and schedule the cleanup task. No live end-to-end run or cleanup schedule is claimed yet.
