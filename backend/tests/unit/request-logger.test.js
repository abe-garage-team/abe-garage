import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';

process.env.NODE_ENV = 'production';
const { requestLogger } = await import('../../src/middleware/request-logger.js');

function response(statusCode) {
  const res = new EventEmitter();
  res.statusCode = statusCode;
  res.getHeader = () => undefined;
  return res;
}

function captureLogs(run) {
  const lines = [];
  const original = console.log;
  console.log = (line) => lines.push(JSON.parse(line));
  try {
    run();
  } finally {
    console.log = original;
  }
  return lines;
}

test('logs one JSON line per finished request with ids, route, status and duration', () => {
  const req = {
    id: 'req-1',
    method: 'GET',
    originalUrl: '/api/orders?page=2',
    cookies: {},
    user: { employee_id: 5, role_id: 1, session_id: 12 },
  };
  const res = response(200);
  const lines = captureLogs(() => {
    let called = false;
    requestLogger(req, res, () => {
      called = true;
    });
    assert.equal(called, true);
    res.emit('finish');
  });
  assert.equal(lines.length, 1);
  const line = lines[0];
  assert.equal(line.event, 'request');
  assert.equal(line.request_id, 'req-1');
  assert.equal(line.method, 'GET');
  assert.equal(line.route, '/api/orders');
  assert.equal(line.status_code, 200);
  assert.equal(line.employee_id, 5);
  assert.equal(line.session_id, 12);
  assert.equal(typeof line.duration_ms, 'number');
  assert.equal(Object.keys(line).includes('cookies'), false);
});

test('uses req.logRoute so public tracking bearer hashes never reach the log', () => {
  const secret = 'a'.repeat(64);
  const req = {
    id: 'req-2',
    method: 'GET',
    originalUrl: '/api/public/orders/' + secret,
    logRoute: '/api/public/orders/:order_hash',
  };
  const res = response(404);
  const lines = captureLogs(() => {
    requestLogger(req, res, () => {});
    res.emit('finish');
  });
  assert.equal(lines[0].route, '/api/public/orders/:order_hash');
  assert.equal(JSON.stringify(lines[0]).includes(secret), false);
  assert.equal(lines[0].employee_id, null);
  assert.equal(lines[0].session_id, null);
});
