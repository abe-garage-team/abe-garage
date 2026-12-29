import { pool } from '../../../config/db.js';
import { AppError } from '../../../utils/errors/index.js';
import { ROLES } from '../../../constants/roles.js';

const ORDER_STATUS_NAMES = {
  1: 'Awaiting approval',
  2: 'Approved',
  3: 'In progress',
  4: 'Completed',
  5: 'Declined',
};

// Every technician action leaves a row in order_history, like the order and billing services do.
async function recordJobHistory(db, orderId, employeeId, action, details) {
  await db.execute(
    'INSERT INTO order_history (order_id, employee_id, action, details) VALUES (?, ?, ?, ?)',
    [orderId, employeeId, action, JSON.stringify(details)],
  );
}

// Service to assign an active technician to an order line (BE-035)
export async function assignTechnician(lineId, technicianId, actor) {
  // Verify the order line exists and fetch its parent order status
  const [lines] = await pool.execute(
    `SELECT ol.line_id, ol.order_id, o.status AS order_status
     FROM order_lines ol
     JOIN orders o ON o.order_id = ol.order_id
     WHERE ol.line_id = ?`,
    [lineId],
  );

  if (lines.length === 0) {
    throw new AppError('Order line not found', 404);
  }

  const line = lines[0];

  // Reject if the parent order is already completed or declined
  if (line.order_status === 4 || line.order_status === 5) {
    throw new AppError('Cannot assign technician to a closed order', 409);
  }

  // Verify the employee exists, is a technician, and is active
  const [employees] = await pool.execute(
    `SELECT employee_id, role_id, active,
            CONCAT(first_name, ' ', last_name) AS technician_name
     FROM employees
     WHERE employee_id = ?`,
    [technicianId],
  );

  if (employees.length === 0) {
    throw new AppError('Employee not found', 404);
  }

  const employee = employees[0];

  if (employee.role_id !== ROLES.TECHNICIAN) {
    throw new AppError('The selected employee is not a technician', 409, {
      errors: { technician_id: 'Employee must have the Technician role' },
    });
  }

  if (!employee.active) {
    throw new AppError('The selected technician is inactive', 409, {
      errors: { technician_id: 'Technician must be active' },
    });
  }

  await pool.execute('UPDATE order_lines SET technician_id = ? WHERE line_id = ?', [
    technicianId,
    lineId,
  ]);
  await recordJobHistory(pool, line.order_id, actor?.employee_id ?? null, 'job_assigned', {
    line_id: line.line_id,
    technician_id: employee.employee_id,
  });

  return {
    line_id: line.line_id,
    order_id: line.order_id,
    technician_id: employee.employee_id,
    technician_name: employee.technician_name,
  };
}

// Service to list all assigned jobs for the logged-in technician (BE-036)
export async function listMyJobs(employeeId, { line_status, page = 1, limit = 10 }) {
  const currentPage = Math.max(1, Number(page) || 1);
  const currentLimit = Math.max(1, Math.min(100, Number(limit) || 10));
  const offset = (currentPage - 1) * currentLimit;

  const conditions = ['ol.technician_id = ?', 'o.status IN (2, 3, 4)'];
  const params = [employeeId];

  if (line_status !== undefined && line_status !== '') {
    conditions.push('ol.line_status = ?');
    params.push(Number(line_status));
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total
     FROM order_lines ol
     JOIN orders o ON o.order_id = ol.order_id
     ${where}`,
    params,
  );
  const total = countRows[0].total;

  const [rows] = await pool.execute(
    `SELECT
       ol.line_id,
       ol.order_id,
       ol.service_version_id,
       ol.agreed_price AS line_price,
       ol.line_status,
       ol.started_at,
       ol.done_at,
       ol.technician_note,
       o.status AS order_status,
       sv.name AS service_name,
       c.customer_id,
       CONCAT(c.first_name, ' ', c.last_name) AS customer_name,
       v.vehicle_id,
       v.year,
       v.make,
       v.model,
       v.plate
     FROM order_lines ol
     JOIN orders o ON o.order_id = ol.order_id
     JOIN service_versions sv ON sv.service_version_id = ol.service_version_id
     JOIN vehicles v ON v.vehicle_id = o.vehicle_id
     JOIN customers c ON c.customer_id = v.customer_id
     ${where}
     ORDER BY o.created_at DESC, ol.order_id DESC, ol.line_id DESC
     LIMIT ? OFFSET ?`,
    [...params, currentLimit, offset],
  );

  return {
    jobs: rows.map((row) => ({
      ...row,
      order_status_name: ORDER_STATUS_NAMES[row.order_status] ?? null,
    })),
    pagination: {
      total,
      page: currentPage,
      limit: currentLimit,
      total_pages: Math.ceil(total / currentLimit),
    },
  };
}

// Service to start or finish a technician job line (BE-037)
export async function updateJobStatus(lineId, lineStatus, actor) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [lines] = await conn.execute(
      `SELECT ol.line_id, ol.order_id, ol.line_status, ol.technician_id, o.status AS order_status
       FROM order_lines ol
       JOIN orders o ON o.order_id = ol.order_id
       WHERE ol.line_id = ?
       FOR UPDATE`,
      [lineId],
    );

    if (lines.length === 0) {
      throw new AppError('Order line not found', 404);
    }

    const line = lines[0];

    // Technicians can only update their own assigned lines
    if (actor.role_id === ROLES.TECHNICIAN && actor.employee_id !== line.technician_id) {
      throw new AppError('You are not assigned to this job line', 403);
    }

    // Order must be approved or in progress
    if (![2, 3].includes(line.order_status)) {
      throw new AppError('Job line cannot be updated — order is not active', 409);
    }

    // Only allow forward transitions: 0→1 or 1→2
    const currentStatus = line.line_status;
    if (lineStatus !== currentStatus + 1) {
      throw new AppError(
        `Invalid status transition: ${currentStatus} → ${lineStatus}. Only forward steps are allowed`,
        409,
      );
    }

    const now = new Date();
    const setStarted = lineStatus === 1 ? ', started_at = ?' : '';
    const setDone = lineStatus === 2 ? ', done_at = ?' : '';
    const extraParams = lineStatus === 1 || lineStatus === 2 ? [now] : [];

    await conn.execute(
      `UPDATE order_lines SET line_status = ? ${setStarted}${setDone} WHERE line_id = ?`,
      [lineStatus, ...extraParams, lineId],
    );
    await recordJobHistory(
      conn,
      line.order_id,
      actor.employee_id,
      lineStatus === 1 ? 'job_started' : 'job_done',
      {
        line_id: line.line_id,
        technician_id: line.technician_id,
        previous_status: currentStatus,
        new_status: lineStatus,
        at: now.toISOString(),
      },
    );

    // Recompute parent order status based on all its lines
    const [allLines] = await conn.execute(
      'SELECT line_status FROM order_lines WHERE order_id = ?',
      [line.order_id],
    );

    const allDone = allLines.every((l) => l.line_status === 2);
    const anyStarted = allLines.some((l) => l.line_status >= 1);
    const newOrderStatus = allDone ? 4 : anyStarted ? 3 : line.order_status;

    if (newOrderStatus === 4) {
      await conn.execute('UPDATE orders SET status = ?, completed_at = ? WHERE order_id = ?', [
        newOrderStatus,
        now,
        line.order_id,
      ]);
    } else {
      await conn.execute('UPDATE orders SET status = ?, completed_at = NULL WHERE order_id = ?', [
        newOrderStatus,
        line.order_id,
      ]);
    }

    const [updated] = await conn.execute(
      'SELECT line_id, line_status, started_at, done_at, order_id FROM order_lines WHERE line_id = ?',
      [lineId],
    );

    await conn.commit();

    return {
      ...updated[0],
      order_status: newOrderStatus,
      order_status_name: ORDER_STATUS_NAMES[newOrderStatus] ?? null,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// Service to add or edit a technician work note on a job line (BE-038)
export async function updateJobNote(lineId, technicianNote, actor) {
  const [lines] = await pool.execute(
    `SELECT ol.line_id, ol.order_id, ol.technician_id, o.status AS order_status
     FROM order_lines ol
     JOIN orders o ON o.order_id = ol.order_id
     WHERE ol.line_id = ?`,
    [lineId],
  );

  if (lines.length === 0) {
    throw new AppError('Order line not found', 404);
  }

  const line = lines[0];

  // Technicians can only note on their own assigned lines
  if (actor.role_id === ROLES.TECHNICIAN && actor.employee_id !== line.technician_id) {
    throw new AppError('You are not assigned to this job line', 403);
  }

  // Order must be approved, in progress, or completed — not awaiting or declined
  if (![2, 3, 4].includes(line.order_status)) {
    throw new AppError('Notes cannot be added to this order at its current status', 409);
  }

  await pool.execute('UPDATE order_lines SET technician_note = ? WHERE line_id = ?', [
    technicianNote,
    lineId,
  ]);

  return { line_id: line.line_id, technician_note: technicianNote };
}
