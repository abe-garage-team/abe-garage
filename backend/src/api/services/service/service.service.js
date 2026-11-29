import { pool } from '../../../config/db.js';
import { AppError } from '../../../utils/errors/index.js';
import { env } from '../../../config/env.js';

// Service to create a new repair service in the catalogue (BE-025)
// createdBy is the employee_id of the admin making the request
export async function createService({ name, description = '', price, labor_hours = 0, active = true }, createdBy) {
  // Check for duplicate name among current service versions
  const [existing] = await pool.execute(
    `SELECT sv.service_id FROM service_versions sv
     WHERE sv.name = ?
     AND sv.version_number = (
       SELECT MAX(sv2.version_number) FROM service_versions sv2 WHERE sv2.service_id = sv.service_id
     )`,
    [name],
  );

  if (existing.length > 0) {
    throw new AppError('A service with this name already exists', 409, {
      errors: { name: 'Service name already exists' },
    });
  }

  // Insert service identity record (name/price live in service_versions)
  const [serviceResult] = await pool.execute(
    'INSERT INTO services (active) VALUES (?)',
    [active ? 1 : 0],
  );
  const serviceId = serviceResult.insertId;

  // Insert first immutable version record
  await pool.execute(
    `INSERT INTO service_versions (service_id, version_number, name, description, default_price, labor_hours, created_by)
     VALUES (?, 1, ?, ?, ?, ?, ?)`,
    [serviceId, name, description, price, labor_hours, createdBy],
  );

  // Return the full record via the view that merges both tables
  const [rows] = await pool.execute(
    `SELECT service_id, active, created_at, service_version_id, version_number,
            name, description, price, labor_hours
     FROM v_current_services WHERE service_id = ?`,
    [serviceId],
  );

  const service = rows[0];
  return { ...service, active: Boolean(service.active) };
}

// Service to list and search the staff service catalogue (BE-026)
export async function listServices({ search, active, page = 1, limit = 10 }) {
  const currentPage = Math.max(1, Number(page) || 1);
  const currentLimit = Math.max(1, Math.min(100, Number(limit) || 10));
  const offset = (currentPage - 1) * currentLimit;

  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(name LIKE ? OR description LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  if (active !== undefined && active !== '') {
    conditions.push('active = ?');
    params.push(active === 'true' || active === true ? 1 : 0);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM v_current_services ${where}`,
    params,
  );
  const total = countRows[0].total;

  const [rows] = await pool.execute(
    `SELECT service_id, active, created_at, service_version_id, version_number,
            name, description, price, labor_hours
     FROM v_current_services ${where}
     ORDER BY name ASC, service_id ASC
     LIMIT ? OFFSET ?`,
    [...params, currentLimit, offset],
  );

  return {
    services: rows.map((s) => ({ ...s, active: Boolean(s.active) })),
    pagination: {
      total,
      page: currentPage,
      limit: currentLimit,
      pages: Math.ceil(total / currentLimit),
    },
  };
}

// Service to edit or deactivate a repair service (BE-027)
// updatedBy is the employee_id of the admin making the request
export async function updateService(serviceId, fields, updatedBy) {
  const [existing] = await pool.execute(
    'SELECT service_id FROM services WHERE service_id = ?',
    [serviceId],
  );

  if (existing.length === 0) {
    throw new AppError('Service not found', 404);
  }

  // Update active flag on the services identity table
  if (fields.active !== undefined) {
    await pool.execute(
      'UPDATE services SET active = ? WHERE service_id = ?',
      [fields.active ? 1 : 0, serviceId],
    );
  }

  // Content changes (name/desc/price/labor_hours) require a new immutable version
  const contentFields = ['name', 'description', 'price', 'labor_hours'];
  const hasContentChange = contentFields.some((f) => fields[f] !== undefined);

  if (hasContentChange) {
    // Get the current latest version to build on top of
    const [currentRows] = await pool.execute(
      `SELECT version_number, name, description, default_price, labor_hours
       FROM service_versions
       WHERE service_id = ?
       ORDER BY version_number DESC LIMIT 1`,
      [serviceId],
    );
    const current = currentRows[0];

    // Check new name uniqueness if name is changing
    if (fields.name !== undefined && fields.name !== current.name) {
      const [nameDup] = await pool.execute(
        `SELECT sv.service_id FROM service_versions sv
         WHERE sv.name = ?
         AND sv.service_id != ?
         AND sv.version_number = (
           SELECT MAX(sv2.version_number) FROM service_versions sv2 WHERE sv2.service_id = sv.service_id
         )`,
        [fields.name, serviceId],
      );
      if (nameDup.length > 0) {
        throw new AppError('A service with this name already exists', 409, {
          errors: { name: 'Service name already exists' },
        });
      }
    }

    // Append new immutable version (triggers block UPDATE/DELETE on this table)
    await pool.execute(
      `INSERT INTO service_versions (service_id, version_number, name, description, default_price, labor_hours, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        serviceId,
        current.version_number + 1,
        fields.name ?? current.name,
        fields.description ?? current.description,
        fields.price ?? current.default_price,
        fields.labor_hours ?? current.labor_hours,
        updatedBy,
      ],
    );
  }

  // Return the latest state via view
  const [rows] = await pool.execute(
    `SELECT service_id, active, created_at, service_version_id, version_number,
            name, description, price, labor_hours
     FROM v_current_services WHERE service_id = ?`,
    [serviceId],
  );

  const service = rows[0];
  return { ...service, active: Boolean(service.active) };
}

// Service to list active services for the public marketing site (BE-028)
export async function listPublicServices({ search, page = 1, limit = 10 }) {
  const currentPage = Math.max(1, Number(page) || 1);
  const currentLimit = Math.max(1, Math.min(100, Number(limit) || 10));
  const offset = (currentPage - 1) * currentLimit;

  const conditions = ['active = 1'];
  const params = [];

  if (search) {
    conditions.push('(name LIKE ? OR description LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM v_current_services ${where}`,
    params,
  );
  const total = countRows[0].total;

  const [rows] = await pool.execute(
    `SELECT service_id, name, description, price, labor_hours
     FROM v_current_services ${where}
     ORDER BY name ASC, service_id ASC
     LIMIT ? OFFSET ?`,
    [...params, currentLimit, offset],
  );

  return {
    services: rows.map((s) => ({
      service_id: s.service_id,
      name: s.name,
      description: s.description,
      price: s.price,
      labor_hours: s.labor_hours,
      price_includes_vat: false,
      currency: env.currency,
    })),
    pagination: {
      total,
      page: currentPage,
      limit: currentLimit,
      pages: Math.ceil(total / currentLimit),
    },
  };
}