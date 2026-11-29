import { DateTime } from 'luxon';
import { AppError } from '../../../utils/errors/index.js';

export function getDashboardPeriods(now, timezone) {
  const local = DateTime.fromJSDate(now, { zone: timezone });
  if (!local.isValid) throw new AppError('Invalid dashboard timezone or clock', 500);
  const day = local.startOf('day');
  const week = local.startOf('week'); // ISO weeks start on Monday.
  const month = local.startOf('month');
  return {
    asOf: local.toUTC().toISO({ suppressMilliseconds: true }),
    dayStart: day.toUTC().toISO(),
    dayEnd: day.plus({ days: 1 }).toUTC().toISO(),
    weekStart: week.toUTC().toISO({ suppressMilliseconds: true }),
    weekEnd: week.plus({ weeks: 1 }).toUTC().toISO(),
    monthStart: month.toUTC().toISO({ suppressMilliseconds: true }),
    monthEnd: month.plus({ months: 1 }).toUTC().toISO(),
  };
}

export function toDatabaseTime(iso) {
  return DateTime.fromISO(iso, { zone: 'utc' }).toFormat('yyyy-MM-dd HH:mm:ss.SSS');
}
