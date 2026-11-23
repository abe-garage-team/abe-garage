# Operational dashboard (BE-046)

GET /api/dashboard is implemented for active Managers and Admins. Send no body or query
parameters. The response contains timezone, as_of, counters and money, and uses Cache-Control:
no-store. Missing/expired/revoked sessions return 401; inactive staff and Technicians return 403.

## Counters

- awaiting_approval: status 1.
- in_progress: status 3 (approved but unstarted status 2 is not included).
- completed_today: status 4 with completed_at in the garage's current local day.
- unpaid: status 4 and paid=false, including completed orders not yet invoiced.

The counters use v_orders, matching order-list filters without multiplying rows by job count.
The service captures its clock once and uses one database transaction for settings and summaries.
It creates no orders, invoices, payments or history. Authentication may still touch sessions.

## Money and dates

Currency comes from garage_settings; totals include only paid orders in that currency, so
different currencies are never added together. Payment totals use the protected stored order
financial facts from v_order_financials and cash_payments.paid_at, not order creation or invoice
issue time. SQL sums DECIMAL values and shared minor-unit helpers return exact decimal strings.
No payments produce 0.00. No technician financial endpoint is exposed.

GARAGE_TIMEZONE defaults to Africa/Addis_Ababa. Luxon 3.7.2 calculates local calendar boundaries:
day starts at midnight, week starts Monday midnight, month starts on day 1. SQL predicates use
inclusive UTC starts and exclusive next-boundary timestamps. This measures complete calendar
periods, not rolling 7/30 days. Boundary conversion handles daylight-saving changes without
assuming every day has 24 hours. Invalid timezone/clock configuration returns a centralized error.
The service clock argument exists only for tests; clients cannot choose it through the endpoint.

At the contract fixture 2026-10-25T12:00:00Z, the week begins 2026-10-18T21:00:00Z and the month
begins 2026-09-30T21:00:00Z. as_of identifies the clock used to choose these periods; records
dated inside a full period contribute according to the documented range, not the invoice date.

Run npm ci after pulling to install the pinned date library. No schema migration is needed.
Date calculations use the official Luxon API: https://moment.github.io/luxon/api-docs/.

## Verification

node --test backend/tests/unit/dashboard-periods.test.js checks Sunday/Monday, New Year,
month edges, DST and invalid configurations. The shared MySQL acceptance fixture covers empty
results, permissions, unknown queries, counters, stored VAT/totals, exact inclusive/exclusive
boundaries, payment dates versus issue dates, currency filtering and reads without audit writes.
In Git Bash run DATABASE_INTEGRATION=true npm test --workspace backend to require MySQL checks.
Those fixtures use their own random database and remove it after testing.

Postman Dashboard > Read operational dashboard requires an office login and no body/query.
The client dashboard UI is outside this backend task.
