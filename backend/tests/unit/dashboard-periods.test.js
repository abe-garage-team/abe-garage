import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDashboardPeriods,
  toDatabaseTime,
} from '../../src/api/dashboard/service/dashboard-periods.js';

test('Sunday fixture uses Monday and local month starts in Addis Ababa', () => {
  const result = getDashboardPeriods(new Date('2026-10-25T12:00:00Z'), 'Africa/Addis_Ababa');
  assert.equal(result.asOf, '2026-10-25T12:00:00Z');
  assert.equal(result.weekStart, '2026-10-18T21:00:00Z');
  assert.equal(result.monthStart, '2026-09-30T21:00:00Z');
  assert.equal(toDatabaseTime(result.dayStart), '2026-10-24 21:00:00.000');
  assert.equal(toDatabaseTime(result.dayEnd), '2026-10-25 21:00:00.000');
});
test('local Monday and New Year boundaries are independent of UTC date', () => {
  const monday = getDashboardPeriods(new Date('2026-10-25T21:00:00Z'), 'Africa/Addis_Ababa');
  assert.equal(monday.weekStart, '2026-10-25T21:00:00Z');
  const year = getDashboardPeriods(new Date('2026-12-31T21:00:00Z'), 'Africa/Addis_Ababa');
  assert.equal(year.monthStart, '2026-12-31T21:00:00Z');
  assert.equal(toDatabaseTime(year.monthEnd), '2027-01-31 21:00:00.000');
});
test('DST days use calendar boundaries rather than a fixed 24 hours', () => {
  const spring = getDashboardPeriods(new Date('2026-03-08T16:00:00Z'), 'America/New_York');
  const fall = getDashboardPeriods(new Date('2026-11-01T16:00:00Z'), 'America/New_York');
  assert.equal((Date.parse(spring.dayEnd) - Date.parse(spring.dayStart)) / 3600000, 23);
  assert.equal((Date.parse(fall.dayEnd) - Date.parse(fall.dayStart)) / 3600000, 25);
});
test('invalid timezone and clock fail clearly', () => {
  assert.throws(() => getDashboardPeriods(new Date(), 'Not/AZone'));
  assert.throws(() => getDashboardPeriods(new Date('invalid'), 'Africa/Addis_Ababa'));
});
