import test from 'node:test';
import assert from 'node:assert/strict';
import { errorHandler } from '../../src/middleware/error-handler.js';

process.env.NODE_ENV = 'production';
const { publicTrackingPrivacy } = await import('../../src/middleware/public-tracking-privacy.js');
const { publicOrderStatusService } =
  await import('../../src/api/tracking/service/tracking.service.js');

function response() {
  return {
    headers: {},
    headersSent: false,
    set(name, value) {
      this.headers[name] = value;
      return this;
    },
    status(value) {
      this.statusCode = value;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    },
  };
}
test('public tracking requires HTTPS in production and sets privacy headers before errors', () => {
  const req = { secure: false };
  const res = response();
  let error;
  publicTrackingPrivacy(req, res, (e) => {
    error = e;
  });
  assert.equal(error.statusCode, 400);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.equal(res.headers['Referrer-Policy'], 'no-referrer');
  assert.equal(req.logRoute, '/api/public/orders/:order_hash');
  publicTrackingPrivacy({ secure: true }, response(), (e) => {
    error = e;
  });
  assert.equal(error, undefined);
});
test('public server errors never log bearer hashes or raw database error details', () => {
  const secret = 'a'.repeat(64);
  const logs = [];
  const original = console.error;
  console.error = (line) => logs.push(line);
  try {
    const res = response();
    errorHandler(
      new Error('Database failed for token ' + secret),
      {
        id: 'test',
        method: 'GET',
        originalUrl: '/api/public/orders/' + secret,
        logRoute: '/api/public/orders/:order_hash',
      },
      res,
      () => {},
    );
    assert.equal(res.statusCode, 500);
    assert.equal(res.body.data, null);
    assert.equal(JSON.stringify(logs).includes(secret), false);
    assert.equal(JSON.stringify(res.body).includes(secret), false);
    assert.equal(JSON.parse(logs[0]).route, '/api/public/orders/:order_hash');
  } finally {
    console.error = original;
  }
});
test('malformed public hashes return a uniform 404 before any database access', async () => {
  for (const hash of ['', '24', 'A'.repeat(64), 'g'.repeat(64), 'a'.repeat(63), "' OR 1=1 --"]) {
    await assert.rejects(
      publicOrderStatusService(hash),
      (e) => e.statusCode === 404 && e.message === 'Order not found' && e.data === null,
    );
  }
});
