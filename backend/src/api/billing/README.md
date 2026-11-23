# Billing

BE-040 is implemented: POST /api/orders/:order_id/invoice.
BE-041 is implemented: GET /api/orders/:order_id/invoice.
BE-042 is implemented: PATCH /api/orders/:order_id/payment.

## Issue invoice

Authenticate with the existing staff session cookie and send the trusted Origin header.
Only active Manager/Admin accounts may issue invoices. Send no body (even {} is rejected),
no query parameters, and a positive unsigned 32-bit order ID.

First issuance returns 201; repeat issuance returns 200 with the same invoice number,
issue timestamp and document facts. A completed order must have at least one line and every
line must be done. Other states return 409; a missing order returns 404. All errors use
centralized middleware. The issuing actor is taken exclusively from the verified session.

## Persistence and immutability

The existing normalized schema is authoritative. No JSON invoice_snapshot, duplicated totals,
new tables or migrations are needed. invoices stores historical garage/customer/vehicle facts.
Immutable service_versions and protected order_lines store line descriptions/prices; orders
stores immutable tax/currency/identity. Source rows are locked while first capturing identity.
The parent order is locked first to serialize issuance, edits and concurrent requests.
The unique invoices.order_id and invoice_number constraints provide additional protection.
Invoice creation and the invoice_issued audit event commit atomically using withTransaction.

Existing schema triggers prohibit invoice edits/deletes, order identity/tax/currency changes,
invoiced completion-state changes, invoiced line price/identity/progress changes, and service
version edits. Customer/garage/vehicle master data can still change without altering issued
invoice contact or vehicle fields. No payment or order-status mutation occurs when issuing.

The presenter calculates exact decimal totals using shared BigInt minor-unit helpers and the
stored order VAT rate, not the current garage rate. garage.vat_rate in this document is that
same agreed rate. paid, paid_at and paid_received_by come from cash_payments and remain live
metadata outside the immutable document facts. Internal notes, tracking hashes, passwords,
session data and issuer details are not exposed.

## Verification and manual use

Run node --test backend/tests/unit/invoice-issuance.test.js for service and exact-money checks.
In Git Bash, run DATABASE_INTEGRATION=true node --test backend/tests/integration/invoice-issuance.test.js
to require the MySQL/HTTP acceptance checks. They create a unique be040_test_<random> database,
apply the real schema/migrations, and remove that database afterward. The configured DB user
must have CREATE/DROP DATABASE privileges. Development records are not mutated. If MySQL
is unavailable, the default suite skips acceptance; DATABASE_INTEGRATION=true makes it fail.

Acceptance covers roles, inactive/expired/revoked sessions, CSRF, input validation, exact totals,
201/200, snapshot stability, concurrent requests, actual schema immutability, rollback, and live
payment metadata. Use fixtures while BE-037 technician completion remains unimplemented.

In Postman, log in as Manager/Admin, set invoice_order_id to an existing completed order, then
send Billing > Issue invoice. Repeat it to see 200 and the same document. Do not fabricate
completion in a shared database. The server returns printable JSON; PDF rendering is a client task.

## Read invoice (BE-041)

GET /api/orders/:order_id/invoice requires an active Manager/Admin session. Send no body or
query parameters. It returns 200 with the same document fields as issuance and message
"Read issued invoice successful". Missing orders and not-yet-issued invoices return 404.
GET never calls the issuance function, creates an invoice, or adds an order history event.
Authentication may still touch/extend the existing session as in other protected endpoints.

getInvoiceService uses a transaction to read the invoice and its ordered lines from one
consistent database snapshot. The first SELECT uses v_invoice_financials for stored invoice
identity, agreed financial facts and live payment metadata; the second reads v_invoice_lines.
Both results go through the existing presentInvoice function. This keeps POST and GET output
consistent without repeating formatting or calculating rules. Customer/garage/vehicle profile
edits do not replace the invoice's historical fields.

The shared MySQL/HTTP test suite covers both BE-040 and BE-041, including GET before issuance,
role/session failures, invalid IDs/query fields, repeated reads without audit writes, historical
snapshot stability and payment updates. Postman Billing > Read invoice uses invoice_order_id
and the existing login cookie. Issue an invoice first; a GET cannot issue one for you.

## Cash payment (BE-042)

PATCH /api/orders/:order_id/payment requires an active Manager/Admin session, a trusted Origin
header, and exactly {"paid": true}. False, strings, amounts, methods, timestamps, collector IDs,
unknown fields and query parameters are rejected. There are no partial payments or refunds.

recordCashPaymentService locks the parent order first, then the invoice and payment. Missing
orders return 404; incomplete orders or missing invoices return 409. On first settlement, it
inserts a cash_payments row and a payment_recorded order_history event in the same transaction.
The database supplies the UTC paid_at value; received_by comes from the authenticated session.
If either insert fails, neither persists. Repeat and concurrent requests return the original
collector/time without writing another payment or audit event. The cash_payments primary key
is an additional uniqueness guard. Issued document facts and order status are not changed.

The response is 200 with order_id, invoice_number, paid, paid_at, paid_received_by, total and
currency. Total comes from the existing invoice financial view, never a client amount. The
invoice GET endpoint immediately reflects the committed payment while retaining the historical
invoice identity. Future dashboard totals must group payment by cash_payments.paid_at, not the
order creation or invoice issue date.

Use Postman Billing > Record cash payment after issuing the invoice. invoice_order_id selects
the order. Send it again with a different authorized user to verify that the original collector
and time remain unchanged. The shared isolated MySQL acceptance suite covers strict inputs,
roles/sessions/CSRF, prerequisite errors, repeat settlement, concurrent calls, and a simulated
audit-write failure followed by successful retry. Its failure trigger exists only in the unique
temporary test database and is removed afterward. No schema migration is needed.
