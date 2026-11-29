import { pool } from '../../../config/db.js';
import { AppError } from '../../../utils/errors/index.js';
import { env } from '../../../config/env.js';

// Service to create a new repair service in the catalogue (BE-025)
export async function createService({ name, description, price, labor_hours, active = true }) {
    // Check for duplicate service name
    const [existing] = await pool.execute(
        'SELECT service_id FROM services WHERE name = ?',
        [name],
    );

    if (existing.length > 0) {
        throw new AppError('A service with this name already exists', 409, {
            errors: { name: 'Service name already exists' },
        });
    }

    const [result] = await pool.execute(
        `INSERT INTO services (name, description, price, labor_hours, active)
     VALUES (?, ?, ?, ?, ?)`,
        [name, description ?? null, price, labor_hours ?? null, active],
    );

    const [rows] = await pool.execute(
        `SELECT service_id, name, description, price, labor_hours, active, created_at
     FROM services WHERE service_id = ?`,
        [result.insertId],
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
        `SELECT COUNT(*) AS total FROM services ${where}`,
        params,
    );
    const total = countRows[0].total;

    const [rows] = await pool.execute(
        `SELECT service_id, name, description, price, labor_hours, active, created_at
     FROM services ${where}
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
export async function updateService(serviceId, fields) {
    const [existing] = await pool.execute(
        'SELECT service_id, name FROM services WHERE service_id = ?',
        [serviceId],
    );

    if (existing.length === 0) {
        throw new AppError('Service not found', 404);
    }

    // If name is being changed, check it is not taken by another service
    if (fields.name !== undefined) {
        const [nameDup] = await pool.execute(
            'SELECT service_id FROM services WHERE name = ? AND service_id != ?',
            [fields.name, serviceId],
        );
        if (nameDup.length > 0) {
            throw new AppError('A service with this name already exists', 409, {
                errors: { name: 'Service name already exists' },
            });
        }
    }

    const allowedColumns = ['name', 'description', 'price', 'labor_hours', 'active'];
    const setClauses = [];
    const values = [];

    for (const col of allowedColumns) {
        if (fields[col] !== undefined) {
            setClauses.push(`${col} = ?`);
            values.push(col === 'active' ? (fields[col] ? 1 : 0) : fields[col]);
        }
    }

    await pool.execute(
        `UPDATE services SET ${setClauses.join(', ')} WHERE service_id = ?`,
        [...values, serviceId],
    );

    const [rows] = await pool.execute(
        `SELECT service_id, name, description, price, labor_hours, active, created_at
     FROM services WHERE service_id = ?`,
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
        `SELECT COUNT(*) AS total FROM services ${where}`,
        params,
    );
    const total = countRows[0].total;

    const [rows] = await pool.execute(
        `SELECT service_id, name, description, price, labor_hours
     FROM services ${where}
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