import test from 'node:test';
import assert from 'node:assert/strict';
import { parseUtcDateTime } from '../../src/utils/dates.js';

test('parses a zone-less MySQL DATETIME string as UTC, whatever the process time zone', () => {
  const parsed = parseUtcDateTime('2026-12-07 15:23:45.123456');
  assert.equal(parsed.toISOString(), '2026-12-07T15:23:45.123Z');
});

test('leaves values that already carry a zone or are Dates untouched', () => {
  assert.equal(parseUtcDateTime('2026-12-07T15:23:45Z').toISOString(), '2026-12-07T15:23:45.000Z');
  assert.equal(
    parseUtcDateTime('2026-12-07T10:23:45-05:00').toISOString(),
    '2026-12-07T15:23:45.000Z',
  );
  const d = new Date('2026-01-01T00:00:00Z');
  assert.equal(parseUtcDateTime(d), d);
});
