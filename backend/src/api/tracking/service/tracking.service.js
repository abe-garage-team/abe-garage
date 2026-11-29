import { pool, withTransaction } from '../../../config/db.js';
import { BadRequestError, NotFoundError } from '../../../utils/errors/index.js';
import { toIsoUtc } from '../../../utils/serialize.js';
import { moneyToMinor, formatMinor } from '../../../shared/order-domain/money.js';

import { resendOrderEmail } from '../../../shared/notifications/notification.service.js';

const STATUS_NAMES = {
  1: 'Awaiting approval',
  2: 'Approved',
  3: 'In progress',
  4: 'Completed',
  5: 'Declined',
};

export async function publicOrderStatusService(orderHash) {
  if (typeof orderHash !== 'string' || !/^[a-f0-9]{64}$/.test(orderHash)) {
    throw new NotFoundError('Order not found');
  }
  return withTransaction(async (db) => {
    // Explicit public columns only: never load customer contacts, VIN, notes or staff identities.
    const [[order]] = await db.execute(
      `SELECT o.order_id, o.status, o.estimated_ready_date, o.notes_for_customer,
              o.subtotal, o.vat_rate, o.vat_amount, o.total, o.currency, o.paid,
              v.year, v.make, v.model, v.color, v.plate
       FROM v_orders o JOIN vehicles v ON v.vehicle_id=o.vehicle_id
       WHERE o.order_hash = ?`,
      [orderHash],
    );
    if (!order) throw new NotFoundError('Order not found');
    const [jobs] = await db.execute(
      `SELECT sv.name AS service_name, ol.line_status
       FROM order_lines ol JOIN service_versions sv ON sv.service_version_id=ol.service_version_id
       WHERE ol.order_id=? ORDER BY ol.line_id`,
      [order.order_id],
    );
    return {
      order_id: Number(order.order_id),
      vehicle: {
        year: Number(order.year),
        make: order.make,
        model: order.model,
        color: order.color,
        plate: order.plate,
      },
      status: Number(order.status),
      status_name: STATUS_NAMES[Number(order.status)],
      estimated_ready_date: toIsoUtc(order.estimated_ready_date),
      notes_for_customer: order.notes_for_customer ?? null,
      jobs: jobs.map((job) => ({
        service_name: job.service_name,
        line_status: Number(job.line_status),
      })),
      subtotal: formatMinor(moneyToMinor(order.subtotal)),
      vat_rate: formatMinor(moneyToMinor(order.vat_rate)),
      vat_amount: formatMinor(moneyToMinor(order.vat_amount)),
      total: formatMinor(moneyToMinor(order.total)),
      currency: order.currency,
      paid: Number(order.paid) === 1,
    };
  });
}

export async function resendStatusEmailService(orderId, actorId) {
  if (
    !Number.isSafeInteger(orderId) ||
    orderId < 1 ||
    orderId > 4294967295 ||
    !Number.isSafeInteger(actorId) ||
    actorId < 1
  ) {
    throw new BadRequestError('Order and actor IDs must be positive integers');
  }
  // Read current contact details, even when the customer is inactive.
  const [[order]] = await pool.execute(
    `SELECT o.order_id, o.order_hash, o.status, c.email, c.first_name, c.last_name
     FROM orders o JOIN vehicles v ON v.vehicle_id=o.vehicle_id
     JOIN customers c ON c.customer_id=v.customer_id WHERE o.order_id=?`,
    [orderId],
  );
  if (!order) throw new NotFoundError('Order not found');

  // SMTP happens outside a database transaction; the adapter records the result.
  // It throws a safe 503 on failure, which the controller forwards centrally.
  await resendOrderEmail({
    to: order.email,
    customerName: [order.first_name, order.last_name].filter(Boolean).join(' '),
    orderHash: order.order_hash,
    orderId: Number(order.order_id),
    status: Number(order.status),
    employeeId: actorId,
  });
  return { order_id: Number(order.order_id), email_status: 'sent' };
}
