import { withTransaction } from '../../../config/db.js';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/errors/index.js';
import { moneyToMinor, formatMinor } from '../../../shared/order-domain/money.js';
import { getDashboardPeriods, toDatabaseTime } from './dashboard-periods.js';

// The optional clock is for fixture tests, never supplied by an HTTP request.
export async function getDashboardService(now = new Date()) {
  const periods = getDashboardPeriods(now, env.timezone);
  return withTransaction(async (db) => {
    const [[settings]] = await db.execute(
      'SELECT currency FROM garage_settings WHERE settings_id=1',
    );
    if (!settings) throw new AppError('Garage settings not configured', 500);
    const [[counts]] = await db.execute(
      `SELECT COALESCE(SUM(status=1),0) AS awaiting_approval,
              COALESCE(SUM(status=3),0) AS in_progress,
              COALESCE(SUM(status=4 AND completed_at>=? AND completed_at<?),0) AS completed_today,
              COALESCE(SUM(status=4 AND paid=0),0) AS unpaid
       FROM v_orders`,
      [toDatabaseTime(periods.dayStart), toDatabaseTime(periods.dayEnd)],
    );
    const [[money]] = await db.execute(
      `SELECT COALESCE(SUM(CASE WHEN cp.paid_at>=? AND cp.paid_at<? THEN f.total ELSE 0 END),0) AS paid_this_week,
              COALESCE(SUM(CASE WHEN cp.paid_at>=? AND cp.paid_at<? THEN f.total ELSE 0 END),0) AS paid_this_month
       FROM cash_payments cp JOIN invoices i ON i.invoice_id=cp.invoice_id
       JOIN v_order_financials f ON f.order_id=i.order_id WHERE f.currency=?`,
      [
        toDatabaseTime(periods.weekStart),
        toDatabaseTime(periods.weekEnd),
        toDatabaseTime(periods.monthStart),
        toDatabaseTime(periods.monthEnd),
        settings.currency,
      ],
    );
    return {
      timezone: env.timezone,
      as_of: periods.asOf,
      counters: {
        awaiting_approval: Number(counts.awaiting_approval),
        in_progress: Number(counts.in_progress),
        completed_today: Number(counts.completed_today),
        unpaid: Number(counts.unpaid),
      },
      money: {
        currency: settings.currency,
        week_start: periods.weekStart,
        month_start: periods.monthStart,
        paid_this_week: formatMinor(moneyToMinor(money.paid_this_week)),
        paid_this_month: formatMinor(moneyToMinor(money.paid_this_month)),
      },
    };
  });
}
