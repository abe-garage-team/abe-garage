# Order tracking

BE-044 is implemented: GET /api/public/orders/:order_hash.
BE-045 (staff resend endpoint) remains a separate task.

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
