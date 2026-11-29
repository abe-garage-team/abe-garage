import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

// An isolated schema is created and dropped; never seed or mutate the developer's database.
dotenv.config({ path: new URL('../../.env', import.meta.url) });
const schema = 'be040_test_' + randomBytes(8).toString('hex');
process.env.DB_NAME = schema;
process.env.AUTH_TOKEN_PEPPER = randomBytes(32).toString('hex');
process.env.MAIL_ADAPTER = 'fake';
process.env.FRONTEND_URL = 'https://garage.example.com';
const { env } = await import('../../src/config/env.js');
const { database: _database, connectionLimit: _limit, ...serverConfig } = env.db;

test('Billing and public tracking MySQL/HTTP acceptance', async (t) => {
  let serverDb;
  try {
    serverDb = await mysql.createConnection(serverConfig);
  } catch (error) {
    if (process.env.DATABASE_INTEGRATION === 'true') throw error;
    t.skip('MySQL unavailable; set DATABASE_INTEGRATION=true to require acceptance checks');
    return;
  }
  let db;
  let pool;
  let httpServer;
  t.after(async () => {
    if (httpServer) await new Promise((resolve) => httpServer.close(resolve));
    if (pool) await pool.end();
    if (db) await db.end();
    // The generated identifier cannot contain SQL syntax or match the development database.
    assert.match(schema, /^be040_test_[a-f0-9]{16}$/);
    try {
      await serverDb.query('DROP DATABASE IF EXISTS `' + schema + '`');
    } finally {
      await serverDb.end();
    }
  });
  await serverDb.query(
    'CREATE DATABASE `' + schema + '` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci',
  );
  db = await mysql.createConnection({ ...serverConfig, database: schema, dateStrings: true });
  const { applyBaselineSchema, ensureMigrationLedger, applyPendingMigrations } =
    await import('../../src/shared/setup/migrations.js');
  await applyBaselineSchema(db);
  await ensureMigrationLedger(db);
  await applyPendingMigrations(db);
  const dbModule = await import('../../src/config/db.js');
  pool = dbModule.pool;
  const { issueInvoiceService, createBillingService } =
    await import('../../src/api/billing/service/billing.service.js');
  const { createSessionForEmployee } = await import('../../src/shared/sessions/session.store.js');
  const { buildSignedCookieValue } = await import('../../src/shared/auth/tokens.js');
  const { app } = await import('../../index.js');

  const staff = {};
  for (const [name, role, active] of [
    ['admin', 3, 1],
    ['manager', 2, 1],
    ['technician', 1, 1],
    ['inactive', 2, 0],
  ]) {
    const [r] = await db.execute(
      'INSERT INTO employees (email, first_name, last_name, phone, password_hash, role_id, active) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name + '@example.com', name, 'Test', '0900000000', 'unused-test-hash', role, active],
    );
    const session = await createSessionForEmployee(r.insertId, {});
    staff[name] = {
      id: r.insertId,
      token: session.token,
      cookie: env.auth.cookieName + '=' + encodeURIComponent(buildSignedCookieValue(session.token)),
    };
  }
  await db.execute(
    'INSERT INTO garage_settings (settings_id, name, address, phone, email, vat_rate, currency) VALUES (1, ?, ?, ?, ?, ?, ?)',
    ['Test Garage', 'Addis', '0110000000', 'garage@example.com', '99.00', 'ETB'],
  );
  const { getDashboardService } =
    await import('../../src/api/dashboard/service/dashboard.service.js');
  await t.test(
    'BE-046 empty database returns zero counters and decimal money strings',
    async () => {
      const result = await getDashboardService(new Date('2026-10-25T12:00:00Z'));
      assert.deepEqual(result.counters, {
        awaiting_approval: 0,
        in_progress: 0,
        completed_today: 0,
        unpaid: 0,
      });
      assert.equal(result.money.paid_this_week, '0.00');
      assert.equal(result.money.paid_this_month, '0.00');
    },
  );
  const [c] = await db.execute(
    'INSERT INTO customers (first_name,last_name,email,phone) VALUES (?,?,?,?)',
    ['Sara', 'Tesfaye', 'sara@example.com', '0912345678'],
  );
  const [v] = await db.execute(
    'INSERT INTO vehicles (customer_id,year,make,model,vehicle_type,mileage,plate,vin,color) VALUES (?,?,?,?,?,?,?,?,?)',
    [c.insertId, 2020, 'Toyota', 'Corolla', 'Sedan', 65000, 'TEST-040', null, 'White'],
  );
  const [s] = await db.execute('INSERT INTO services () VALUES ()');
  const [sv] = await db.execute(
    'INSERT INTO service_versions (service_id,version_number,name,description,default_price,labor_hours,created_by) VALUES (?,1,?,?,?,?,?)',
    [s.insertId, 'Oil change', 'Original service description', '0.10', '0.50', staff.admin.id],
  );
  async function order({ completed = true, line = true } = {}) {
    const [o] = await db.execute(
      'INSERT INTO orders (vehicle_id,created_by,status,order_hash,vat_rate,currency,estimated_ready_date) VALUES (?,?,1,?,?,?,DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 1 DAY))',
      [v.insertId, staff.admin.id, randomBytes(32).toString('hex'), '5.00', 'ETB'],
    );
    if (line)
      await db.execute(
        'INSERT INTO order_lines (order_id,service_version_id,agreed_price) VALUES (?,?,?)',
        [o.insertId, sv.insertId, '0.10'],
      );
    if (completed) {
      await db.execute('UPDATE orders SET status = 2 WHERE order_id = ?', [o.insertId]);
      if (line) {
        await db.execute(
          'UPDATE order_lines SET technician_id=?,line_status=1,started_at=UTC_TIMESTAMP(6) WHERE order_id=?',
          [staff.technician.id, o.insertId],
        );
        await db.execute(
          'UPDATE order_lines SET line_status=2,done_at=UTC_TIMESTAMP(6) WHERE order_id=?',
          [o.insertId],
        );
      }
      await db.execute(
        'UPDATE orders SET status=4,completed_at=UTC_TIMESTAMP(6) WHERE order_id=?',
        [o.insertId],
      );
    }
    return o.insertId;
  }
  httpServer = app.listen(0, '127.0.0.1');
  await once(httpServer, 'listening');
  const base = 'http://127.0.0.1:' + httpServer.address().port;
  async function post(id, who = 'manager', body, origin = new URL(env.frontendUrl).origin) {
    const headers = { Origin: origin };
    if (who) headers.Cookie = staff[who].cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const [pathId, queryString] = String(id).split('?');
    const requestUrl =
      base + '/api/orders/' + pathId + '/invoice' + (queryString ? '?' + queryString : '');
    const response = await fetch(requestUrl, {
      method: 'POST',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }
  async function getInvoice(id, who = 'manager') {
    const headers = {};
    if (who) headers.Cookie = staff[who].cookie;
    const response = await fetch(base + '/api/orders/' + id + '/invoice', { headers });
    return { status: response.status, body: await response.json() };
  }

  const id = await order();
  await t.test(
    'BE-041 returns 404 before issuance without creating invoice or audit rows',
    async () => {
      const response = await getInvoice(id);
      assert.equal(response.status, 404);
      assert.equal(response.body.data, null);
      assert.equal((await getInvoice(4294967295)).status, 404);
      const [[invoices]] = await db.execute('SELECT COUNT(*) AS n FROM invoices WHERE order_id=?', [
        id,
      ]);
      const [[history]] = await db.execute(
        'SELECT COUNT(*) AS n FROM order_history WHERE order_id=?',
        [id],
      );
      assert.equal(Number(invoices.n), 0);
      assert.equal(Number(history.n), 0);
    },
  );
  let issued;
  await t.test(
    'missing, revoked, expired, inactive and technician sessions are rejected',
    async () => {
      assert.equal((await post(id, null)).status, 401);
      assert.equal((await post(id, 'inactive')).status, 403);
      assert.equal((await post(id, 'technician')).status, 403);
      const session = await createSessionForEmployee(staff.manager.id, {});
      staff.revoked = {
        cookie:
          env.auth.cookieName + '=' + encodeURIComponent(buildSignedCookieValue(session.token)),
      };
      await db.execute('DELETE FROM sessions WHERE employee_id=? AND token_hash=?', [
        staff.manager.id,
        (await import('../../src/shared/auth/tokens.js')).hashToken(session.token),
      ]);
      assert.equal((await post(id, 'revoked')).status, 401);
      const expired = await createSessionForEmployee(staff.manager.id, {});
      staff.expired = {
        cookie:
          env.auth.cookieName + '=' + encodeURIComponent(buildSignedCookieValue(expired.token)),
      };
      await db.execute(
        'UPDATE sessions SET created_at=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 2 DAY),expires_at=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 1 DAY) WHERE token_hash=?',
        [(await import('../../src/shared/auth/tokens.js')).hashToken(expired.token)],
      );
      assert.equal((await post(id, 'expired')).status, 401);
    },
  );
  await t.test('manager creates 201 with the agreed safe shape and stored tax', async () => {
    const result = await post(id);
    assert.equal(result.status, 201, JSON.stringify(result.body));
    issued = result.body.data;
    assert.equal(issued.invoice_number, 'INV-' + String(id).padStart(6, '0'));
    assert.deepEqual(
      [issued.subtotal, issued.vat_rate, issued.vat_amount, issued.total],
      ['0.10', '5.00', '0.01', '0.11'],
    );
    assert.equal(issued.garage.vat_rate, '5.00');
    assert.equal(issued.vehicle.vin, null);
    assert.equal(issued.paid, false);
    assert.deepEqual(
      Object.keys(issued).sort(),
      [
        'order_id',
        'document_type',
        'issued_at',
        'garage',
        'customer',
        'vehicle',
        'lines',
        'subtotal',
        'vat_rate',
        'vat_amount',
        'total',
        'currency',
        'status',
        'invoice_number',
        'paid',
        'paid_at',
        'paid_received_by',
      ].sort(),
    );
  });
  await t.test('admin repeat returns 200 and master edits do not alter the document', async () => {
    await db.execute('UPDATE customers SET first_name=? WHERE customer_id=?', [
      'Changed',
      c.insertId,
    ]);
    await db.execute('UPDATE vehicles SET plate=?,mileage=mileage+1 WHERE vehicle_id=?', [
      'CHANGED-040',
      v.insertId,
    ]);
    await db.execute('UPDATE garage_settings SET name=? WHERE settings_id=1', ['Changed']);
    const result = await post(id, 'admin');
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.data, issued);
    const [[audit]] = await db.execute(
      "SELECT COUNT(*) AS n FROM order_history WHERE order_id=? AND action='invoice_issued'",
      [id],
    );
    assert.equal(Number(audit.n), 1);
  });
  await t.test(
    'BE-041 GET returns the historical document without invoice/history writes',
    async () => {
      const result = await getInvoice(id);
      assert.equal(result.status, 200);
      assert.equal(result.body.message, 'Read issued invoice successful');
      assert.deepEqual(result.body.data, issued);
      assert.deepEqual((await getInvoice(id, 'admin')).body.data, issued);
      const [[audit]] = await db.execute(
        'SELECT COUNT(*) AS n FROM order_history WHERE order_id=?',
        [id],
      );
      assert.equal(Number(audit.n), 1);
    },
  );
  await t.test('BE-041 GET enforces active office sessions and validates input', async () => {
    for (const [who, status] of [
      [null, 401],
      ['revoked', 401],
      ['expired', 401],
      ['inactive', 403],
      ['technician', 403],
    ]) {
      assert.equal((await getInvoice(id, who)).status, status);
    }
    for (const invalid of ['0', '-1', 'abc', '1.5', '4294967296']) {
      assert.equal((await getInvoice(invalid)).status, 400);
    }
    const result = await fetch(base + '/api/orders/' + id + '/invoice?unknown=1', {
      headers: { Cookie: staff.manager.cookie },
    });
    assert.equal(result.status, 400);
  });
  await t.test('invalid input and CSRF fail without inserting invoices', async () => {
    for (const invalid of ['0', '-1', '1.5', 'abc', '4294967296'])
      assert.equal((await post(invalid)).status, 400);
    for (const body of [{}, { invoice_number: 'fake' }, { paid: true }, []])
      assert.equal((await post(id, 'admin', body)).status, 400);
    assert.equal((await post(id + '?unknown=1')).status, 400);
    assert.equal((await post(id, 'admin', undefined, 'https://untrusted.example')).status, 403);
    assert.equal((await post(4294967295)).status, 404);
  });
  await t.test('unfinished, declined, empty and inconsistent work cannot be invoiced', async () => {
    for (const status of [1, 2, 3, 5]) {
      const pending = await order({ completed: false });
      if (status !== 1)
        await db.execute('UPDATE orders SET status=? WHERE order_id=?', [status, pending]);
      assert.equal((await post(pending)).status, 409);
    }
    const empty = await order({ line: false });
    assert.equal((await post(empty)).status, 409);
    const unfinished = await order({ completed: false });
    await db.execute('UPDATE orders SET status=4,completed_at=UTC_TIMESTAMP(6) WHERE order_id=?', [
      unfinished,
    ]);
    assert.equal((await post(unfinished)).status, 409);
  });
  await t.test('simultaneous issue requests create one document and one audit event', async () => {
    const concurrent = await order();
    const results = await Promise.all([post(concurrent), post(concurrent, 'admin')]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 201]);
    assert.deepEqual(results[0].body.data, results[1].body.data);
    const [[row]] = await db.execute('SELECT COUNT(*) AS n FROM invoices WHERE order_id=?', [
      concurrent,
    ]);
    assert.equal(Number(row.n), 1);
    const [[audit]] = await db.execute(
      "SELECT COUNT(*) AS n FROM order_history WHERE order_id=? AND action='invoice_issued'",
      [concurrent],
    );
    assert.equal(Number(audit.n), 1);
  });
  await t.test('financial and historical invoice facts remain immutable in MySQL', async () => {
    for (const [sql, params] of [
      ['UPDATE invoices SET garage_name=? WHERE order_id=?', ['tampered', id]],
      ['UPDATE order_lines SET agreed_price=? WHERE order_id=?', ['99.00', id]],
      ['DELETE FROM order_lines WHERE order_id=?', [id]],
      ['UPDATE orders SET vat_rate=? WHERE order_id=?', ['99.00', id]],
      ['UPDATE orders SET status=3,completed_at=NULL WHERE order_id=?', [id]],
      ['UPDATE service_versions SET name=? WHERE service_version_id=?', ['tampered', sv.insertId]],
      ['UPDATE vehicles SET customer_id=customer_id+1 WHERE vehicle_id=?', [v.insertId]],
    ])
      await assert.rejects(db.execute(sql, params), (error) => error.sqlState === '45000');
    assert.deepEqual((await post(id)).body.data, issued);
  });
  await t.test(
    'payment metadata is live without changing the issued identity or totals',
    async () => {
      const [[invoice]] = await db.execute('SELECT invoice_id FROM invoices WHERE order_id=?', [
        id,
      ]);
      await db.execute('INSERT INTO cash_payments (invoice_id,received_by) VALUES (?,?)', [
        invoice.invoice_id,
        staff.manager.id,
      ]);
      const result = await post(id);
      assert.equal(result.body.data.paid, true);
      const read = await getInvoice(id);
      assert.equal(read.status, 200);
      assert.deepEqual(read.body.data, result.body.data);
      assert.equal(result.body.data.paid_received_by, staff.manager.id);
      assert.deepEqual(
        { ...result.body.data, paid: false, paid_at: null, paid_received_by: null },
        issued,
      );
    },
  );

  async function pay(
    id,
    who = 'manager',
    body = { paid: true },
    origin = new URL(env.frontendUrl).origin,
  ) {
    const headers = { 'Content-Type': 'application/json', Origin: origin };
    if (who) headers.Cookie = staff[who].cookie;
    const response = await fetch(base + '/api/orders/' + id + '/payment', {
      method: 'PATCH',
      headers,
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }
  await t.test('BE-042 enforces role/session checks and strict payment input', async () => {
    for (const [who, status] of [
      [null, 401],
      ['revoked', 401],
      ['expired', 401],
      ['inactive', 403],
      ['technician', 403],
    ])
      assert.equal((await pay(id, who)).status, status);
    for (const body of [
      {},
      { paid: false },
      { paid: 'true' },
      { paid: 1 },
      { paid: null },
      { paid: true, total: '0.01' },
      { paid: true, paid_at: '2020-01-01' },
      { paid: true, paid_received_by: 1 },
      [],
    ])
      assert.equal((await pay(id, 'manager', body)).status, 400);
    for (const invalid of [0, -1, 'abc', '1.5', 4294967296])
      assert.equal((await pay(invalid)).status, 400);
    assert.equal(
      (await pay(id, 'manager', { paid: true }, 'https://untrusted.example')).status,
      403,
    );
    assert.equal((await pay(4294967295)).status, 404);
  });
  await t.test(
    'BE-042 requires a completed order and issued invoice without creating payment',
    async () => {
      const incomplete = await order({ completed: false });
      const unissued = await order();
      assert.equal((await pay(incomplete)).status, 409);
      assert.equal((await pay(unissued)).status, 409);
    },
  );
  await t.test(
    'BE-042 records full cash settlement once and preserves the first collector and time',
    async () => {
      const paymentOrder = await order();
      await post(paymentOrder);
      const first = await pay(paymentOrder);
      assert.equal(first.status, 200, JSON.stringify(first.body));
      assert.equal(first.body.message, 'Record cash payment successful');
      assert.deepEqual(
        Object.keys(first.body.data).sort(),
        [
          'order_id',
          'invoice_number',
          'paid',
          'paid_at',
          'paid_received_by',
          'total',
          'currency',
        ].sort(),
      );
      assert.equal(first.body.data.paid, true);
      assert.equal(first.body.data.paid_received_by, staff.manager.id);
      assert.equal(first.body.data.total, '0.11');
      assert.equal(first.body.data.currency, 'ETB');
      assert.ok(first.body.data.paid_at);
      assert.deepEqual((await pay(paymentOrder, 'admin')).body.data, first.body.data);
      const [[audit]] = await db.execute(
        "SELECT COUNT(*) AS n FROM order_history WHERE order_id=? AND action='payment_recorded'",
        [paymentOrder],
      );
      assert.equal(Number(audit.n), 1);
      const read = await getInvoice(paymentOrder);
      assert.equal(read.body.data.paid, true);
      assert.equal(read.body.data.paid_at, first.body.data.paid_at);
      assert.equal(read.body.data.status, 4);
    },
  );
  await t.test(
    'BE-042 simultaneous settlements create one payment and one audit record',
    async () => {
      const concurrent = await order();
      await post(concurrent);
      const results = await Promise.all([pay(concurrent), pay(concurrent, 'admin')]);
      assert.deepEqual(
        results.map((r) => r.status),
        [200, 200],
      );
      assert.deepEqual(results[0].body.data, results[1].body.data);
      const [[row]] = await db.execute(
        'SELECT COUNT(*) AS n FROM cash_payments cp JOIN invoices i ON i.invoice_id=cp.invoice_id WHERE i.order_id=?',
        [concurrent],
      );
      const [[audit]] = await db.execute(
        "SELECT COUNT(*) AS n FROM order_history WHERE order_id=? AND action='payment_recorded'",
        [concurrent],
      );
      assert.equal(Number(row.n), 1);
      assert.equal(Number(audit.n), 1);
    },
  );
  await t.test('BE-042 audit failure rolls payment back and hides database errors', async () => {
    const failed = await order();
    await post(failed);
    await db.query(
      "CREATE TRIGGER be042_test_audit_failure BEFORE INSERT ON order_history FOR EACH ROW BEGIN IF NEW.action='payment_recorded' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Test audit failure'; END IF; END",
    );
    try {
      const result = await pay(failed);
      assert.equal(result.status, 500);
      assert.equal(result.body.data, null);
      assert.equal(JSON.stringify(result.body).includes('Test audit failure'), false);
      assert.equal((await getInvoice(failed)).body.data.paid, false);
    } finally {
      await db.query('DROP TRIGGER be042_test_audit_failure');
    }
    assert.equal((await pay(failed)).status, 200);
  });
  await t.test('failed transaction rolls back invoice and history together', async () => {
    const rollbackOrder = await order();
    const service = createBillingService({
      transaction: (work) =>
        dbModule.withTransaction(async (connection) => {
          await work(connection);
          throw new Error('Forced rollback');
        }),
    });
    await assert.rejects(
      service.issueInvoiceService(rollbackOrder, staff.admin.id),
      /Forced rollback/,
    );
    const [[row]] = await db.execute('SELECT COUNT(*) AS n FROM invoices WHERE order_id=?', [
      rollbackOrder,
    ]);
    const [[audit]] = await db.execute('SELECT COUNT(*) AS n FROM order_history WHERE order_id=?', [
      rollbackOrder,
    ]);
    assert.equal(Number(row.n), 0);
    assert.equal(Number(audit.n), 0);
    assert.equal((await issueInvoiceService(rollbackOrder, staff.admin.id)).created, true);
  });
  async function lookup(hash) {
    const response = await fetch(base + '/api/public/orders/' + hash);
    return { status: response.status, body: await response.json(), headers: response.headers };
  }
  const publicOrder = await order();
  const [[publicRow]] = await db.execute('SELECT order_hash FROM orders WHERE order_id=?', [
    publicOrder,
  ]);
  const publicHash = publicRow.order_hash;
  await db.execute('UPDATE orders SET notes_for_customer=?,internal_notes=? WHERE order_id=?', [
    'Please call before collection.',
    'PRIVATE_INTERNAL_NOTE',
    publicOrder,
  ]);
  await db.execute('UPDATE order_lines SET technician_note=? WHERE order_id=?', [
    'PRIVATE_TECHNICIAN_NOTE',
    publicOrder,
  ]);
  await t.test(
    'BE-044 public lookup returns only the documented fields without login',
    async () => {
      const result = await lookup(publicHash);
      assert.equal(result.status, 200, JSON.stringify(result.body));
      assert.equal(result.body.message, 'Read private-link customer order status successful');
      const data = result.body.data;
      assert.deepEqual(
        Object.keys(data).sort(),
        [
          'order_id',
          'vehicle',
          'status',
          'status_name',
          'estimated_ready_date',
          'notes_for_customer',
          'jobs',
          'subtotal',
          'vat_rate',
          'vat_amount',
          'total',
          'currency',
          'paid',
        ].sort(),
      );
      assert.deepEqual(
        Object.keys(data.vehicle).sort(),
        ['year', 'make', 'model', 'color', 'plate'].sort(),
      );
      assert.deepEqual(Object.keys(data.jobs[0]).sort(), ['service_name', 'line_status'].sort());
      assert.equal(data.order_id, publicOrder);
      assert.equal(data.status, 4);
      assert.equal(data.status_name, 'Completed');
      assert.equal(data.notes_for_customer, 'Please call before collection.');
      assert.deepEqual(
        [data.subtotal, data.vat_rate, data.vat_amount, data.total, data.paid],
        ['0.10', '5.00', '0.01', '0.11', false],
      );
      for (const secret of [
        publicHash,
        'PRIVATE_INTERNAL_NOTE',
        'PRIVATE_TECHNICIAN_NOTE',
        'sara@example.com',
        'password_hash',
        'received_by',
        'technician_id',
        'history',
        'vin',
      ])
        assert.equal(JSON.stringify(data).includes(secret), false);
      assert.equal(result.headers.get('cache-control'), 'no-store');
      assert.equal(result.headers.get('referrer-policy'), 'no-referrer');
    },
  );
  await t.test(
    'BE-044 malformed, numeric and unknown hashes have identical 404 responses',
    async () => {
      const unknown = await lookup('0'.repeat(64));
      assert.equal(unknown.status, 404);
      for (const invalid of ['123', 'a'.repeat(63), 'A'.repeat(64), 'g'.repeat(64)]) {
        const result = await lookup(invalid);
        assert.equal(result.status, 404);
        assert.deepEqual(result.body, unknown.body);
        assert.equal(result.headers.get('cache-control'), 'no-store');
      }
      const query = await lookup(publicHash + '?unknown=1');
      assert.equal(query.status, 400);
    },
  );
  await t.test(
    'BE-044 shows current payment and inactive customer orders without adding business records',
    async () => {
      await post(publicOrder);
      await pay(publicOrder);
      await db.execute('UPDATE customers SET active=0 WHERE customer_id=?', [c.insertId]);
      const before = await db.execute('SELECT COUNT(*) AS n FROM order_history WHERE order_id=?', [
        publicOrder,
      ]);
      for (let i = 0; i < 2; i++) assert.equal((await lookup(publicHash)).body.data.paid, true);
      const after = await db.execute('SELECT COUNT(*) AS n FROM order_history WHERE order_id=?', [
        publicOrder,
      ]);
      assert.deepEqual(after, before);
      await db.execute('UPDATE customers SET active=1 WHERE customer_id=?', [c.insertId]);
    },
  );
  await t.test(
    'BE-044 limits lookup attempts at 120 per IP per minute with Retry-After',
    async () => {
      const { hashRateLimitKey } = await import('../../src/shared/auth/tokens.js');
      const key = hashRateLimitKey(['public-lookup:ip', '127.0.0.1']);
      await db.execute(
        'INSERT INTO auth_rate_limits (key_hash,hit_count,window_ends_at) VALUES (?,119,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 MINUTE)) ON DUPLICATE KEY UPDATE hit_count=119,window_ends_at=DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 MINUTE)',
        [key],
      );
      assert.equal((await lookup(publicHash)).status, 200);
      const limited = await lookup(publicHash);
      assert.equal(limited.status, 429);
      assert.ok(Number(limited.headers.get('retry-after')) >= 1);
      assert.equal(limited.headers.get('cache-control'), 'no-store');
      assert.equal(limited.headers.get('referrer-policy'), 'no-referrer');
      assert.equal(JSON.stringify(limited.body).includes(publicHash), false);
      await db.execute('DELETE FROM auth_rate_limits WHERE key_hash=?', [key]);
    },
  );
  const { getFakeSentMessages, clearFakeSentMessages } =
    await import('../../src/shared/notifications/fake-transport.js');
  const { hashRateLimitKey } = await import('../../src/shared/auth/tokens.js');
  async function resend(id, who = 'manager', body, origin = new URL(env.frontendUrl).origin) {
    const headers = { Origin: origin };
    if (who) headers.Cookie = staff[who].cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const [pathId, query] = String(id).split('?');
    const response = await fetch(
      base + '/api/orders/' + pathId + '/resend-email' + (query ? '?' + query : ''),
      { method: 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) },
    );
    return { status: response.status, body: await response.json(), headers: response.headers };
  }
  async function seedResendLimit(scope, key, count) {
    const hash = hashRateLimitKey(['resend-email:' + scope, String(key)]);
    await db.execute(
      'INSERT INTO auth_rate_limits (key_hash,hit_count,window_ends_at) VALUES (?,?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 MINUTE)) ON DUPLICATE KEY UPDATE hit_count=VALUES(hit_count),window_ends_at=VALUES(window_ends_at)',
      [hash, count],
    );
  }
  await t.test(
    'BE-045 rejects unauthorized and malformed requests without sending mail',
    async () => {
      clearFakeSentMessages();
      for (const [who, status] of [
        [null, 401],
        ['revoked', 401],
        ['expired', 401],
        ['inactive', 403],
        ['technician', 403],
      ])
        assert.equal((await resend(publicOrder, who)).status, status);
      for (const bad of ['0', '-1', 'abc', '1.5', '4294967296'])
        assert.equal((await resend(bad)).status, 400);
      for (const body of [
        {},
        { to: 'attacker@example.com' },
        { order_hash: 'fake' },
        { email: 'fake@example.com' },
        [],
      ])
        assert.equal((await resend(publicOrder, 'manager', body)).status, 400);
      assert.equal((await resend(publicOrder + '?unknown=1')).status, 400);
      assert.equal(
        (await resend(publicOrder, 'manager', undefined, 'https://untrusted.example')).status,
        403,
      );
      assert.equal((await resend(4294967295)).status, 404);
      assert.equal(getFakeSentMessages().length, 0);
    },
  );
  const resendOrder = await order();
  const [[resendRow]] = await db.execute('SELECT order_hash FROM orders WHERE order_id=?', [
    resendOrder,
  ]);
  await t.test(
    'BE-045 uses current email, fixed HTTPS origin and car-ready template for inactive customer history',
    async () => {
      clearFakeSentMessages();
      await db.execute('UPDATE customers SET email=?,active=0 WHERE customer_id=?', [
        'current@example.com',
        c.insertId,
      ]);
      const result = await resend(resendOrder);
      assert.equal(result.status, 200, JSON.stringify(result.body));
      assert.deepEqual(result.body, {
        status: 'success',
        message: 'Resend order tracking email successful',
        data: { order_id: resendOrder, email_status: 'sent' },
      });
      const [message] = getFakeSentMessages();
      assert.equal(message.to, 'current@example.com');
      assert.equal(message.subject, 'Your car is ready — Abe Garage');
      assert.ok(
        message.text.includes('https://garage.example.com/order-status/' + resendRow.order_hash),
      );
      const [history] = await db.execute(
        'SELECT employee_id,action,details FROM order_history WHERE order_id=?',
        [resendOrder],
      );
      assert.deepEqual(history, [
        { employee_id: staff.manager.id, action: 'email_sent', details: null },
      ]);
      assert.equal(JSON.stringify(history).includes(resendRow.order_hash), false);
      await db.execute('UPDATE customers SET active=1 WHERE customer_id=?', [c.insertId]);
    },
  );
  await t.test(
    'BE-045 Admin can resend a noncompleted order using the tracking template',
    async () => {
      clearFakeSentMessages();
      const pending = await order({ completed: false });
      const result = await resend(pending, 'admin');
      assert.equal(result.status, 200);
      assert.equal(getFakeSentMessages()[0].subject, 'Your Abe Garage order');
      const [[row]] = await db.execute('SELECT status FROM orders WHERE order_id=?', [pending]);
      assert.equal(row.status, 1);
    },
  );
  await t.test(
    'BE-045 invalid stored recipient returns safe 503, records failure and preserves the order',
    async () => {
      clearFakeSentMessages();
      const failed = await order();
      const [[before]] = await db.execute('SELECT * FROM orders WHERE order_id=?', [failed]);
      await db.execute('UPDATE customers SET email=? WHERE customer_id=?', [
        'invalid-email',
        c.insertId,
      ]);
      try {
        const result = await resend(failed);
        assert.equal(result.status, 503);
        assert.equal(result.body.message, 'Email could not be sent');
        assert.deepEqual(result.body.data, { order_id: failed, email_status: 'failed' });
        assert.equal(getFakeSentMessages().length, 0);
        const [[after]] = await db.execute('SELECT * FROM orders WHERE order_id=?', [failed]);
        assert.deepEqual(after, before);
        const [history] = await db.execute(
          'SELECT employee_id,action,details FROM order_history WHERE order_id=?',
          [failed],
        );
        assert.deepEqual(history, [
          { employee_id: staff.manager.id, action: 'email_failed', details: null },
        ]);
      } finally {
        await db.execute('UPDATE customers SET email=? WHERE customer_id=?', [
          'current@example.com',
          c.insertId,
        ]);
      }
    },
  );
  await t.test(
    'BE-045 per-order limit applies across callers and returns Retry-After',
    async () => {
      clearFakeSentMessages();
      await seedResendLimit('order', resendOrder, 2);
      assert.equal((await resend(resendOrder, 'manager')).status, 200);
      const result = await resend(resendOrder, 'admin');
      assert.equal(result.status, 429);
      assert.ok(Number(result.headers.get('retry-after')) >= 1);
      assert.equal(getFakeSentMessages().length, 1);
    },
  );
  await t.test('BE-045 per-caller limit applies across orders without sending email', async () => {
    clearFakeSentMessages();
    await seedResendLimit('caller', staff.admin.id, 10);
    const another = await order();
    assert.equal((await resend(another, 'admin')).status, 429);
    assert.equal(getFakeSentMessages().length, 0);
    await seedResendLimit('caller', staff.admin.id, 0);
  });
  await t.test('BE-045 concurrent resends cannot exceed the order limit', async () => {
    clearFakeSentMessages();
    const concurrent = await order();
    await seedResendLimit('caller', staff.manager.id, 0);
    await seedResendLimit('order', concurrent, 2);
    const results = await Promise.all([resend(concurrent), resend(concurrent, 'admin')]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 429]);
    assert.equal(getFakeSentMessages().length, 1);
  });
  await t.test(
    'BE-046 permits office sessions and rejects unauthorized callers/query input',
    async () => {
      for (const [who, status] of [
        [null, 401],
        ['revoked', 401],
        ['expired', 401],
        ['inactive', 403],
        ['technician', 403],
        ['manager', 200],
        ['admin', 200],
      ]) {
        const headers = {};
        if (who) headers.Cookie = staff[who].cookie;
        const result = await fetch(base + '/api/dashboard', { headers });
        assert.equal(result.status, status);
        const body = await result.json();
        if (status === 200) {
          assert.equal(body.message, 'Read operational dashboard successful');
          assert.equal(result.headers.get('cache-control'), 'no-store');
        }
      }
      const invalid = await fetch(base + '/api/dashboard?date=2020-01-01', {
        headers: { Cookie: staff.manager.cookie },
      });
      assert.equal(invalid.status, 400);
    },
  );
  await t.test(
    'BE-046 uses local boundaries, payment dates, stored totals and one declared currency',
    async () => {
      const clock = new Date('2026-10-25T12:00:00Z');
      const before = await getDashboardService(clock);
      // Existing payments were made in November, so the October fixture starts at zero.
      assert.equal(before.money.paid_this_week, '0.00');
      assert.equal(before.money.paid_this_month, '0.00');
      async function historicalPayment(paidAt, currency = 'ETB') {
        const [created] = await db.execute(
          "INSERT INTO orders (vehicle_id,created_by,status,order_hash,vat_rate,currency,estimated_ready_date,created_at) VALUES (?,?,1,?,'5.00',?,'2026-09-02 12:00:00','2026-09-01 00:00:00')",
          [v.insertId, staff.admin.id, randomBytes(32).toString('hex'), currency],
        );
        const orderId = created.insertId;
        await db.execute(
          'INSERT INTO order_lines (order_id,service_version_id,agreed_price) VALUES (?,?,?)',
          [orderId, sv.insertId, '0.10'],
        );
        await db.execute('UPDATE orders SET status=2 WHERE order_id=?', [orderId]);
        await db.execute(
          "UPDATE order_lines SET technician_id=?,line_status=1,started_at='2026-09-01 12:00:00' WHERE order_id=?",
          [staff.technician.id, orderId],
        );
        await db.execute(
          "UPDATE order_lines SET line_status=2,done_at='2026-09-02 12:00:00' WHERE order_id=?",
          [orderId],
        );
        await db.execute(
          "UPDATE orders SET status=4,completed_at='2026-09-02 12:00:00' WHERE order_id=?",
          [orderId],
        );
        const [inserted] = await db.execute(
          `INSERT INTO invoices (order_id,invoice_number,issued_by,issued_at,garage_name,garage_address,garage_phone,garage_email,
          customer_first_name,customer_last_name,customer_email,customer_phone,vehicle_year,vehicle_make,vehicle_model,vehicle_type,vehicle_mileage,vehicle_plate,vehicle_vin,vehicle_color)
         SELECT ?,?,?,'2026-09-02 12:00:00',garage_name,garage_address,garage_phone,garage_email,
          customer_first_name,customer_last_name,customer_email,customer_phone,vehicle_year,vehicle_make,vehicle_model,vehicle_type,vehicle_mileage,vehicle_plate,vehicle_vin,vehicle_color
         FROM invoices WHERE order_id=?`,
          [orderId, 'INV-' + String(orderId).padStart(6, '0'), staff.admin.id, id],
        );
        await db.execute(
          'INSERT INTO cash_payments (invoice_id,received_by,paid_at) VALUES (?,?,?)',
          [inserted.insertId, staff.manager.id, paidAt],
        );
      }
      for (const at of [
        '2026-09-30 20:59:59.999999',
        '2026-09-30 21:00:00',
        '2026-10-18 21:00:00',
        '2026-10-25 21:00:00',
        '2026-10-31 21:00:00',
      ])
        await historicalPayment(at);
      await historicalPayment('2026-10-18 21:00:00', 'USD');
      const start = await order();
      const end = await order();
      await db.execute("UPDATE orders SET completed_at='2026-10-24 21:00:00' WHERE order_id=?", [
        start,
      ]);
      await db.execute("UPDATE orders SET completed_at='2026-10-25 21:00:00' WHERE order_id=?", [
        end,
      ]);
      const awaiting = await order({ completed: false });
      const progress = await order({ completed: false });
      await db.execute('UPDATE orders SET status=3 WHERE order_id=?', [progress]);
      const result = await getDashboardService(clock);
      assert.deepEqual(result.counters, {
        awaiting_approval: before.counters.awaiting_approval + 1,
        in_progress: before.counters.in_progress + 1,
        completed_today: before.counters.completed_today + 1,
        unpaid: before.counters.unpaid + 2,
      });
      assert.equal(result.money.currency, 'ETB');
      assert.equal(result.money.week_start, '2026-10-18T21:00:00Z');
      assert.equal(result.money.month_start, '2026-09-30T21:00:00Z');
      assert.equal(result.money.paid_this_week, '0.11');
      assert.equal(result.money.paid_this_month, '0.33');
      const [[auditBefore]] = await db.execute('SELECT COUNT(*) AS n FROM order_history');
      assert.deepEqual(await getDashboardService(clock), result);
      const [[auditAfter]] = await db.execute('SELECT COUNT(*) AS n FROM order_history');
      assert.deepEqual(auditAfter, auditBefore);
      assert.ok(awaiting > 0);
    },
  );
  async function request(method, path, body, cookie = staff.manager.cookie) {
    const headers = { Origin: new URL(env.frontendUrl).origin };
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(base + '/api' + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: response.status,
      body: await response.json(),
      cookie: response.headers.get('set-cookie')?.split(';')[0],
    };
  }
  await t.test(
    'BE-049 customer to vehicle to estimate and decline workflow uses real endpoints',
    async () => {
      const customer = {
        first_name: 'Acceptance',
        last_name: 'Fixture',
        email: 'workflow@example.com',
        phone: '0911999988',
      };
      const created = await request('POST', '/customers', customer);
      assert.equal(created.status, 201, JSON.stringify(created.body));
      const customerId = created.body.data.customer_id;
      assert.equal((await request('POST', '/customers', customer)).status, 409);
      assert.equal(
        (await request('POST', '/customers', { ...customer, email: 'other@example.com' })).status,
        409,
      );
      const vehicle = {
        customer_id: customerId,
        year: 2020,
        make: 'Toyota',
        model: 'Corolla',
        type: 'Sedan',
        mileage: 100,
        plate: 'ACCEPT-049',
        vin: null,
        color: 'White',
      };
      const added = await request('POST', '/vehicles', vehicle);
      assert.equal(added.status, 201, JSON.stringify(added.body));
      const vehicleId = added.body.data.vehicle_id;
      assert.equal((await request('POST', '/vehicles', vehicle)).status, 409);
      const input = {
        customer_id: customerId,
        vehicle_id: vehicleId,
        lines: [{ service_id: s.insertId }],
        estimated_ready_date: new Date(Date.now() + 86400000).toISOString(),
      };
      const mismatch = await request('POST', '/orders', { ...input, customer_id: c.insertId });
      assert.equal(mismatch.status, 409);
      const invalid = await request('POST', '/orders', { ...input, unexpected: true });
      assert.equal(invalid.status, 400);
      const result = await request('POST', '/orders', input);
      assert.equal(result.status, 201, JSON.stringify(result.body));
      const orderId = result.body.data.order_id;
      assert.equal((await request('GET', '/orders/' + orderId + '/estimate')).status, 200);
      const declined = await request('PATCH', '/orders/' + orderId + '/approval', {
        decision: 'declined',
        approval_method: 'phone',
      });
      assert.equal(declined.status, 200);
      assert.equal(declined.body.data.status, 5);
      assert.equal((await post(orderId)).status, 409);
      assert.equal((await pay(orderId)).status, 409);
      const [[stored]] = await db.execute('SELECT order_hash FROM orders WHERE order_id=?', [
        orderId,
      ]);
      assert.equal((await lookup(stored.order_hash)).body.data.status, 5);
    },
  );
  await t.test(
    'BE-049 password reset is generic, single-use under race, and revokes old sessions',
    async () => {
      const { hashPassword } = await import('../../src/shared/auth/passwords.js');
      const password = 'AcceptancePassword123!';
      const nextPassword = 'ChangedAcceptance123!';
      const [created] = await db.execute(
        'INSERT INTO employees (email,first_name,last_name,phone,password_hash,role_id) VALUES (?,?,?,?,?,2)',
        [
          'acceptance@example.com',
          'Acceptance',
          'Auth',
          '0911888899',
          await hashPassword(password),
        ],
      );
      const login = await request(
        'POST',
        '/auth/login',
        { email: 'acceptance@example.com', password },
        null,
      );
      assert.equal(login.status, 200);
      assert.ok(login.cookie);
      clearFakeSentMessages();
      const eligible = await request(
        'POST',
        '/auth/forgot-password',
        { email: 'acceptance@example.com' },
        null,
      );
      const unknown = await request(
        'POST',
        '/auth/forgot-password',
        { email: 'nobody@example.com' },
        null,
      );
      const inactive = await request(
        'POST',
        '/auth/forgot-password',
        { email: 'inactive@example.com' },
        null,
      );
      assert.equal(eligible.status, 200);
      assert.deepEqual(unknown.body, eligible.body);
      assert.deepEqual(inactive.body, eligible.body);
      const [mail] = getFakeSentMessages();
      assert.ok(mail);
      const resetUrl = mail.text
        .split(String.fromCharCode(10))
        .find((line) => line.startsWith('https://'));
      const token = new URL(resetUrl).searchParams.get('token');
      assert.ok(token);
      const results = await Promise.all([
        request('POST', '/auth/reset-password', { token, new_password: nextPassword }, null),
        request('POST', '/auth/reset-password', { token, new_password: nextPassword }, null),
      ]);
      assert.deepEqual(results.map((r) => r.status).sort(), [200, 400]);
      assert.equal((await request('GET', '/profile', undefined, login.cookie)).status, 401);
      const again = await request(
        'POST',
        '/auth/login',
        { email: 'acceptance@example.com', password: nextPassword },
        null,
      );
      assert.equal(again.status, 200);
      assert.equal(
        (
          await request(
            'PATCH',
            '/auth/password',
            { current_password: nextPassword, new_password: password },
            again.cookie,
          )
        ).status,
        200,
      );
      assert.equal((await request('GET', '/profile', undefined, again.cookie)).status, 401);
      const [[tokens]] = await db.execute(
        'SELECT COUNT(*) AS n FROM password_reset_tokens WHERE employee_id=? AND used_at IS NULL',
        [created.insertId],
      );
      assert.equal(Number(tokens.n), 0);
    },
  );
  await t.test(
    'BE-049 1000-order list benchmark returns consistent pagination under two seconds',
    async (t) => {
      // Raw SQL prepares fixture volume only; the benchmark uses the real HTTP list endpoint.
      for (let batch = 0; batch < 10; batch++) {
        const values = [];
        const rows = [];
        for (let i = 0; i < 100; i++) {
          rows.push("(?,?,1,?,'5.00','ETB',DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 DAY))");
          values.push(v.insertId, staff.admin.id, randomBytes(32).toString('hex'));
        }
        await db.execute(
          'INSERT INTO orders (vehicle_id,created_by,status,order_hash,vat_rate,currency,estimated_ready_date) VALUES ' +
            rows.join(','),
          values,
        );
      }
      const [[count]] = await db.execute('SELECT COUNT(*) AS n FROM orders');
      await request('GET', '/orders?page=1&limit=100'); // warm up connection/query planning
      const samples = [];
      for (let i = 0; i < 3; i++) {
        const start = Date.now();
        const result = await request('GET', '/orders?page=1&limit=100');
        samples.push(Date.now() - start);
        assert.equal(result.status, 200, JSON.stringify(result.body));
        assert.equal(result.body.data.orders.length, 100);
        assert.equal(result.body.data.pagination.total, Number(count.n));
        assert.equal(result.body.data.pagination.total_pages, Math.ceil(Number(count.n) / 100));
      }
      t.diagnostic('HTTP list timings (ms): ' + samples.join(', '));
      assert.ok(Math.max(...samples) < 2000, 'List endpoint exceeded the 2000ms acceptance target');
      const second = await request('GET', '/orders?page=2&limit=100');
      const first = await request('GET', '/orders?page=1&limit=100');
      const ids = new Set(first.body.data.orders.map((o) => o.order_id));
      assert.equal(
        second.body.data.orders.some((o) => ids.has(o.order_id)),
        false,
      );
    },
  );
  await t.test('BE-049 thrown async route errors retain the safe central envelope', async () => {
    const { default: router } = await import('../../src/api/setup/routes/setup.route.js');
    const { asyncHandler } = await import('../../src/utils/async-handler.js');
    router.get(
      '/__acceptance-async-error',
      asyncHandler(async () => {
        throw new Error('SYNTHETIC_PRIVATE_ERROR');
      }),
    );
    const layer = router.stack[router.stack.length - 1];
    try {
      const result = await request('GET', '/__acceptance-async-error');
      assert.equal(result.status, 500);
      assert.deepEqual(result.body, {
        status: 'error',
        message: 'Something went wrong',
        data: null,
        code: 'INTERNAL_ERROR',
      });
    } finally {
      router.stack.splice(router.stack.indexOf(layer), 1);
    }
  });
  await t.test('BE-049 concurrent last-Admin demotions preserve an active Admin', async () => {
    const { updateEmployeeService } =
      await import('../../src/api/employees/service/employee.service.js');
    const [extra] = await db.execute(
      'INSERT INTO employees (email,first_name,last_name,phone,password_hash,role_id) VALUES (?,?,?,?,?,3)',
      ['second-admin@example.com', 'Second', 'Admin', '0911222233', 'unused-test-hash'],
    );
    const actor = { employee_id: staff.admin.id };
    // Repeat each race: timing must not decide whether the loser gets a safe conflict.
    const cases = [
      [{ role_id: 2 }, { role_id: 2 }],
      [{ active: false }, { active: false }],
      [{ role_id: 2 }, { active: false }],
    ];
    for (const inputs of cases) {
      for (let round = 0; round < 10; round += 1) {
        await db.execute('UPDATE employees SET role_id=3, active=1 WHERE employee_id IN (?, ?)', [
          staff.admin.id,
          extra.insertId,
        ]);
        const results = await Promise.allSettled([
          updateEmployeeService(staff.admin.id, inputs[0], actor, {}),
          updateEmployeeService(extra.insertId, inputs[1], actor, {}),
        ]);
        assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
        const failed = results.find((r) => r.status === 'rejected');
        assert.equal(
          failed.reason.statusCode,
          409,
          `round ${round}: ${failed.reason.code}: ${failed.reason.message}`,
        );
        assert.equal(failed.reason.code, 'LAST_ADMIN');
        const [[admins]] = await db.execute(
          'SELECT COUNT(*) AS n FROM employees WHERE role_id=3 AND active=1',
        );
        assert.equal(Number(admins.n), 1);
      }
    }
  });
});
