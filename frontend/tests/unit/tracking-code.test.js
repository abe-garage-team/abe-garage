import test from 'node:test';
import assert from 'node:assert/strict';
import { readTrackingCode } from '../../src/utils/tracking-code.js';
const hash = 'a'.repeat(64);
test('accepts a private code or complete tracking link and returns only its hash', () => {
  assert.equal(readTrackingCode(` ${hash} `), hash);
  assert.equal(
    readTrackingCode(`https://garage.example/order-status/${hash}?utm_source=email`),
    hash,
  );
  assert.equal(readTrackingCode(`http://localhost:5173/order-status/${hash}/`), hash);
});
test('rejects malformed codes, unsafe protocols and unrelated routes', () => {
  for (const input of [
    '',
    null,
    'A'.repeat(64),
    'a'.repeat(63),
    `javascript:alert(1)`,
    `https://example.com/admin/${hash}`,
    `ftp://example.com/order-status/${hash}`,
    `https://example.com/order-status/${hash}/extra`,
  ])
    assert.equal(readTrackingCode(input), '');
});
