# Weekly Progress Journal — Aryan Gupta (Roll No: 1024030455)

**Project Name:** Deadstock Management System (Verified Retail Deadstock Marketplace)
**Role:** Person 2 — Backend, Database & Security Lead (also Proposal & Report Lead, Presentation Design)

---

## Week 1 (Aug 3 - Aug 9): Project Selection
- Participated in group brainstorming with Abhilakshya Puri and Farhan Kansal for project selection.
- Helped settle on the problem statement: an estimated 20-30% of retail inventory value sits idle as slow-moving/dead stock annually, and a verified marketplace (list → verify → publish → purchase) could recover it.

## Week 2 (Aug 10 - Aug 16): Report Drafting
- Set up the LaTeX project (`main.tex`) for the UCS503P project report.
- Drafted the initial Problem Statement and Project Scope sections, framing the solution as a scalable marketplace/workflow system rather than an ML research project.

## Week 3 (Aug 17 - Aug 23): Report Finalization & Presentation
- Finalized and uploaded `Report SE lab.pdf`.
- Built the `Deadstock_Management_System.pptx` deck to present the proposal for review, summarizing the vendor → buyer → compliance-reviewer workflow.

## Week 4 (Aug 24 - Aug 30): Actor & Workflow Definition
- Collaborated with the team to finalize the core actors (Vendor, Buyer, Compliance Reviewer) and the list → verify → publish → purchase loop ahead of diagram modeling.

## Week 5 (Aug 31 - Sep 6): Scope Consistency Check
- Reviewed the team's Use Case Diagram / DFD decisions against the report to keep them consistent, confirming verification stays rule-based/checklist-driven (no ML) per the report's non-research scope constraint.
- Cross-checked that regulated-category listings correctly route through the separate Compliance Review process before publishing.

## Week 6 (Sep 7 - Sep 13): Backend Prototype Implementation (Person 2)

- Sep 8, 09:00 - Reviewed the project documents, repository structure, and Person 2 backend responsibilities.
- Sep 8, 11:00 - Added the shared Prisma schema, relations, enums, indexes, and PostgreSQL migration.
- Sep 8, 12:00 - Added JWT authentication, role middleware, register/login/me endpoints, and bcrypt password hashing.
- Sep 9, 10:30 - Implemented vendor-owned inventory CRUD APIs with Zod validation and centralized error handling.
- Sep 9, 13:15 - Added aging and deadstock calculation, lifecycle timestamps, filtered endpoints, and demo seed data.
- Sep 10, 09:45 - Connected the Person 2 foundation with the Person 3 verification and listings routes and fixed TypeScript integration issues.
- Sep 10, 12:00 - Added authentication, authorization, inventory, aging, and API tests; all 15 tests passed.
- Sep 11, 10:00 - Verified Prisma schema, TypeScript compilation, production build, and documented setup commands and demo accounts.
- Sep 11, 11:30 - Organized the completed work into focused Aryan commits for authentication, database, inventory, testing, and documentation.

## Week 7 (Sep 14 - Sep 20): Person 2 Staging Database, Security & Handoff
- Sep 14, 09:00 - Reviewed deployment requirements and aligned with Person 3 on inventory total stock, listing allocation, reservation, cancellation, and fulfillment semantics. (45 min)
- Sep 15, 10:00 - Drafted the database security and staging validation checklist, including RLS, role privileges, concurrency, and persistence checks. (1 hr)
- Sep 17, 11:00 - Reviewed the order/audit schema contract with Person 3 and recorded the migration and transaction handoff requirements. (1 hr)

## Week 8 (Sep 21 - Sep 27): Migration & Integration Planning
- Sep 22, 10:00 - Reviewed the Prisma migration history and planned how to validate schema changes against clean PostgreSQL before staging. (1 hr)
- Sep 25, 14:00 - Refined the Person 2 staging checklist to include index coverage, deny-by-default access, and explicit stock concurrency tests. (1 hr)

## Week 9 (Sep 28 - Oct 4): Database Security Review
- Sep 29, 10:30 - Audited application-table access assumptions and documented the need to revoke direct Data API privileges for browser-facing roles. (1 hr 30 min)
- Oct 2, 13:00 - Reviewed migration and recovery risks for the order, stock movement, and audit tables. (1 hr)

## Week 10 (Oct 5 - Oct 11): Staging Readiness
- Oct 6, 09:30 - Prepared a staging setup checklist for PostgreSQL connectivity, runtime configuration, admin provisioning, and migration verification. (1 hr)
- Oct 9, 11:00 - Reviewed the integration test expectations with Person 3, including last-unit concurrency and exactly-once restocking on cancellation. (1 hr)

## Week 11 (Oct 12 - Oct 18): Backend Deployment Planning
- Oct 13, 10:00 - Documented the required API environment settings for database access, authentication, frontend origin, and private proof storage. (1 hr)
- Oct 16, 14:00 - Reviewed options for staging health checks and startup readiness requirements. (1 hr)

## Week 12 (Oct 19 - Oct 25): Release Validation Planning
- Oct 20, 09:30 - Organized the clean-database migration, persistence, authorization, and transaction checks into release validation steps. (1 hr)
- Oct 23, 13:30 - Reviewed the backend handoff dependencies with Person 3, including hosted proof storage and frontend/API integration. (1 hr)

## Week 13 (Oct 26 - Nov 1): Security & Operations Checklist
- Oct 27, 10:00 - Added operational checks for private storage configuration, database least privilege, and sensitive environment variables. (1 hr)
- Oct 30, 11:00 - Documented backup and restore rehearsal as a required staging gate before release. (1 hr)

## Week 14 (Nov 2 - Nov 8): Migration Review
- Nov 3, 09:30 - Reviewed the migration set and verified the new order/audit schema and stock constraints against the application contract. (1 hr 30 min)
- Nov 6, 14:00 - Prepared a migration baseline procedure for an existing database whose schema was applied outside Prisma Migrate. (1 hr)

## Week 15 (Nov 9 - Nov 15): Staging Deployment Preparation
- Nov 10, 10:00 - Updated the deployment checklist with API secrets, private admin provisioning, health checks, and rollback requirements. (1 hr)
- Nov 13, 13:00 - Reviewed foreign-key indexing and direct Data API access controls for the planned Supabase staging database. (1 hr)

## Week 16 (Nov 16 - Nov 22): Final Backend Handoff Preparation
- Nov 17, 09:30 - Consolidated the Person 2 staging tasks and dependencies on database credentials and Render access. (1 hr)
- Nov 20, 11:00 - Prepared the staging handoff notes and coordinated the release sequence with Person 3. (1 hr)

## Week 17 (Nov 23 - Nov 29): Supabase Staging Setup & Backend Handoff
- Nov 28, 09:00 - Rechecked the stock contract with Person 3: inventory quantity is total available stock, listing quantity is its allocation, reservation decrements both, cancellation restores both once, and fulfillment records the final movement. (45 min)
- Nov 28, 09:45 - Created the dedicated Deadstock Supabase staging project, keeping the unrelated existing project untouched. (45 min)
- Nov 28, 10:30 - Applied the initial schema and order/audit migrations, added missing foreign-key indexes, revoked direct `anon` and `authenticated` table access, and verified RLS on all eight application tables. (1 hr 30 min)
- Nov 28, 12:00 - Created the private `verification-proofs` bucket with a 5 MiB limit and JPEG, PNG, and PDF allowlist; added production storage readiness checks to API startup and `/api/ready`. (1 hr)
- Nov 28, 13:00 - Recorded the four SQL migrations as applied in Prisma's staging migration history and confirmed their checksums match the repository files. Supabase's ledger separately records bucket creation. (1 hr)
- Nov 28, 14:00 - Added CI coverage for clean PostgreSQL migrations, the gated backend integration test, and frontend tests; local backend/frontend tests, typechecks, builds, and Prisma validation passed. (1 hr 30 min)
- Nov 28, 15:30 - Updated staging handoff documentation and pushed the backend work to `feature/supabase-backend-staging`. (45 min)
- Nov 29 status update: the later release handoff completed the hosted API and frontend configuration, Supabase readiness checks, admin provisioning, and production workflow validation. The recorded live checks cover registration/sign-in, proof upload, regulated-item manual review and approval, verified marketplace publication, buyer reservation, and vendor confirmation/fulfillment. The backup/restore rehearsal remains outstanding; browser-only registration interaction and production cancellation/restock still need a separate manual run.
