# Shared backend acceptance (BE-049)

## Run locally

Use MySQL 8.0.46, the repository Node version, and npm ci. Configure backend/.env locally.
Never commit real credentials, cookies, reset tokens, tracking hashes or exported database data.

- npm test runs backend/frontend suites. MySQL checks may skip if unavailable.
- npm run test:acceptance requires MySQL and fails rather than skipping when it is unreachable.
- npm run acceptance:coverage regenerates the registration inventory and manual Postman cases.
- npm run acceptance:release blocks while required endpoint registrations are missing, then runs
  the required MySQL acceptance suite. Passing registration is necessary, not a release certificate.
- npm run check also runs source/OpenAPI/lint/format checks and a production frontend build.

The shared acceptance fixture is backend/tests/integration/invoice-issuance.test.js (its original
filename is retained for existing commands). It creates a random be040_test_<hex> database,
applies schema/migrations, seeds synthetic staff/customer/vehicle/services and drops only that
generated database afterward. The DB user needs CREATE/DROP DATABASE privileges. Development
records are not mutated. Rate counters, reset tokens, password changes, concurrency tests and
1000 generated orders live only in that isolated database. Fake mail never sends real email.

CI uses MySQL 8.0.46 and requires the acceptance suite before the broader checks.

## Verified implemented paths

- HTTP new customer -> new vehicle -> estimate creation/read -> decline -> invoice/payment denial
  -> public tracking. Duplicate customer email/phone and vehicle plate, order/customer mismatch
  and unknown order input fields are rejected.
- Authentication role/session/CSRF checks; missing, expired, revoked and inactive accounts.
- Forgot-password responses are identical for eligible, unknown and inactive accounts. Two reset
  requests race on one token: one succeeds and one fails. Reset/change invalidate old sessions.
- Concurrent last-Admin changes leave one active Admin. The race exercises real transaction locks.
- Invoice repeat/concurrency, audit rollback, protected financial facts and historical master-data
  changes; exact VAT and rounding checks. The 230.00 -> 34.50 -> 264.50 fixture is in unit tests.
- Payment repeat/concurrency and rollback, public projection/log privacy, resend limits/failures,
  dashboard timezone/currency/payment-date ranges. Automatic-mail failure behavior uses injected
  fake dependencies against the actual order service (not real SMTP).
- 1000 extra order fixtures: three warmed HTTP list measurements must each stay below 2000ms;
  counts/total pages and nonoverlapping pages are checked. Timings are printed by the test runner.
  This is a local fixture benchmark, not a hosted production latency guarantee.
- Shared error tests cover malformed JSON, unknown paths, unexpected/DB errors and safe envelopes.

## Explicit blockers and owner handoff

The inventory now has 45 of 45 endpoint registrations (`npm run acceptance:coverage`). The
service catalogue (BE-025 to BE-028) and technician routes (BE-035 to BE-038) were merged in
PRs #44 to #50, so the earlier blocker is closed. Registration is necessary, not a release
certificate: the items below remain the endpoint owners' responsibility.

M2 must supply runnable tests/requests for assignment -> start -> done, declined-order progress
denial, concurrent final job completions and progress paused during reapproval. Those endpoints
must be connected to the full workflow and BE-043 completion hook. Catalogue price changes after
invoice issuance also require the real service API; current tests cover immutable version guards
and master data edits, not a nonexistent catalogue endpoint. Unknown-field coverage for every
other owner's endpoints remains their responsibility. Each owner adds the remaining documented
error cases and evidence before final release review.

## Postman

Abe-Garage.postman_collection.json remains the curated feature collection. The generated
Abe-Garage.acceptance.postman_collection.json includes contract-derived success and office-role
401/403 cases, plus the public unknown-link check. Import the existing local environment example.
Set only local fixture IDs and local secret values. estimate ready time is generated for tomorrow.

These are manual, fixture-driven cases: do not blindly run every folder against a shared database.
Success requests mutate fixture state; wrong-role requests require changing login; missing-session
requests disable the cookie jar for that request. Restore your office login afterward. Some success
cases require installation keys, reset tokens or explicit prerequisite state. Pending endpoints
intentionally fail assertions until their owners implement them. A repeated invoice POST is 200,
so reset fixture state before a first-issue 201 case. The generated collection does not claim to
replace task-specific business/race tests or every documented error case.

After regenerating, format the two generated JSON files with Prettier before committing them.
