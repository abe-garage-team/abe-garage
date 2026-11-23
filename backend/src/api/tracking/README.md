# Order tracking

BE-044 is implemented: GET /api/public/orders/:order_hash.
BE-045 is implemented: POST /api/orders/:order_id/resend-email.

## Private-link lookup

No staff login is required. The URL is a bearer secret: anyone possessing it can read the
documented customer-facing status. Hashes must be exactly 64 lowercase hexadecimal characters.
Malformed and unknown hashes both return the same 404 Order not found envelope. Request bodies
and query fields are rejected. There are no public approval, payment, or other mutation routes.

The service performs two explicit SELECTs in a consistent transaction: the public order/vehicle
projection, followed by job names and progress. It uses stored order financials and current payment
status. It never selects customer contacts, VIN, internal notes, technician identities/notes,
history, or staff details. The return object lists allowed fields explicitly. Inactive customer
records do not hide historical orders from their valid private links. No business records are
created or changed; the shared MySQL rate limiter necessarily updates its operational counters.

## Privacy and deployment

All responses under /api/public/orders, including failures, receive Cache-Control: no-store and
Referrer-Policy: no-referrer. Privacy middleware runs before body parsing. The application error
logger records a fixed route label instead of the URL and suppresses raw database error messages,
codes and stacks for these requests so hashes cannot appear in error logs.

Production requires HTTPS (req.secure); configure TLS at your reverse proxy and TRUST_PROXY only
for your actual trusted proxy setup. Local development can use HTTP. Configure any proxy/CDN/access
logger to redact /api/public/orders/:order_hash and frontend /order-status/:order_hash paths too;
application sanitization cannot control external infrastructure logs. Do not put real hashes into
documentation, analytics, commits, or shared Postman environments.

The existing MySQL publicLookupRateLimit counts valid and invalid attempts by IP: 120 requests per
minute. Exceeding the limit returns centralized 429 with Retry-After. Counters use hashed keys.

## Verification

In Git Bash, run DATABASE_INTEGRATION=true npm test --workspace backend to require the MySQL suite.
The shared billing/tracking acceptance fixture creates and removes its own random test database,
without changing development records. It covers public access, exact safe field sets, secret
exclusion, unknown/malformed hashes, query rejection, privacy headers, inactive customers,
payment updates, absence of history writes, and the real rate-limit boundary/Retry-After.
public-tracking-privacy.test.js covers production HTTPS and error-log sanitization.

Postman Public tracking > Read order status uses public_order_hash and intentionally no auth.
Set its current local value from a test order's private tracking link. A placeholder hash returns
404 until you supply a real local value. Do not export that real value with the collection.
The frontend tracking page is still a placeholder; implementing that page is a separate UI task.

## Resend order tracking email (BE-045)

POST /api/orders/:order_id/resend-email requires an active Manager/Admin session and trusted
Origin header. Send no body (including no empty JSON object) and no query parameters. The
only input is a positive order ID. Recipient, hash, status and customer name are read from
stored records; the actor is taken from the session. Missing orders return 404. Inactive
customer records remain eligible for historical-order emails.

The service reads current contact data in one query, then calls the existing resendOrderEmail
adapter outside a transaction. Completed orders use the car-ready template; all other states
use the tracking template. The adapter builds the HTTPS link from FRONTEND_URL, validates the
stored recipient, and records email_sent or email_failed in order_history without a link/hash.
No generic send-mail endpoint is exposed. No order facts or payment status are changed.

Success returns 200 with {order_id, email_status: 'sent'}, meaning transport acceptance rather
than inbox delivery. Email/configuration failure returns controlled 503 with generic message
and {order_id, email_status: 'failed'}. Automatic notifications keep their existing safe failure
behavior. History-write failures are logged separately by the adapter and never trigger a
duplicate send after SMTP acceptance; durable delivery/exactly-once guarantees are not claimed.

Two persistent MySQL limits apply after authentication, permissions and validation: 10 attempts
per caller per minute across orders, and 3 per order per minute across callers. Failed sends
and missing-order lookups consume attempts. Invalid input and unauthorized requests do not.
429 includes Retry-After. IDs are canonicalized before rate-limit keys are generated, so
leading zeroes cannot bypass the order limit. Only hashed keys are stored.

Use HTTPS FRONTEND_URL and MAIL_ADAPTER=fake locally to inspect in-memory test messages without
SMTP. HTTP localhost link configuration intentionally returns 503 for explicit resend; it does
not make a broken HTTPS server work by changing the scheme. Use the existing Copy link fallback
with an actually hosted HTTPS frontend. Keep secrets and real tokens out of committed examples.

Postman Order notifications > Resend tracking email uses invoice_order_id only as a convenient
existing order ID variable; an invoice is not required to resend. Log in first and send no body.
Acceptance tests use fake mail and an isolated MySQL database to cover roles/sessions/CSRF,
input rejection, current-recipient/template selection, inactive customers, safe failure/history,
per-order/per-caller limits and simultaneous requests. Live SMTP inbox delivery is not tested.
