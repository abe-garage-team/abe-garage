// Demo data for a public showcase of the application.
//
// Usage (on the server, in backend/ with .env present):
//   read -s DEMO_PASSWORD && export DEMO_PASSWORD && npm run seed:demo && unset DEMO_PASSWORD
//
// - Requires an active Admin (npm run seed:admin) and garage settings.
// - Refuses to run twice: the marker customer below must not exist.
// - Runs in one transaction. Any error rolls everything back.
// - Never writes a password from this file: DEMO_PASSWORD must be set.

import { randomBytes } from 'node:crypto';
import { pool } from '../src/config/db.js';
import { hashPassword } from '../src/shared/auth/passwords.js';
import { ROLES } from '../src/constants/roles.js';
import { ORDER_STATUS, LINE_STATUS } from '../src/constants/order-statuses.js';

const MARKER_EMAIL = 'demo.customer.01@example.com';
const MIN_PASSWORD_LENGTH = 12;

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

// "now" minus N days (+ optional hours), as a Date in UTC.
function daysAgo(days, hours = 0) {
  return new Date(Date.now() - days * DAY - hours * HOUR);
}

// MySQL DATETIME(6) in UTC.
function sql(date) {
  return date.toISOString().slice(0, 23).replace('T', ' ');
}

const employees = [
  {
    email: 'demo.manager@example.com',
    firstName: 'Alem',
    lastName: 'Tadesse',
    phone: '204-555-0101',
    roleId: ROLES.MANAGER,
    active: 1,
  },
  {
    email: 'demo.manager2@example.com',
    firstName: 'Grace',
    lastName: 'Thompson',
    phone: '204-555-0102',
    roleId: ROLES.MANAGER,
    active: 0,
  },
  {
    email: 'demo.tech1@example.com',
    firstName: 'Daniel',
    lastName: 'Fisher',
    phone: '204-555-0111',
    roleId: ROLES.TECHNICIAN,
    active: 1,
  },
  {
    email: 'demo.tech2@example.com',
    firstName: 'Priya',
    lastName: 'Sharma',
    phone: '204-555-0112',
    roleId: ROLES.TECHNICIAN,
    active: 1,
  },
  {
    email: 'demo.tech3@example.com',
    firstName: 'Yonas',
    lastName: 'Mekonnen',
    phone: '204-555-0113',
    roleId: ROLES.TECHNICIAN,
    active: 1,
  },
  {
    email: 'demo.tech4@example.com',
    firstName: 'Marc',
    lastName: 'Tremblay',
    phone: '204-555-0114',
    roleId: ROLES.TECHNICIAN,
    active: 0,
  },
];

const customers = [
  {
    key: 'c01',
    firstName: 'Sarah',
    lastName: 'Friesen',
    email: MARKER_EMAIL,
    phone: '204-555-0201',
  },
  {
    key: 'c02',
    firstName: 'Michael',
    lastName: 'Chen',
    email: 'demo.customer.02@example.com',
    phone: '204-555-0202',
  },
  {
    key: 'c03',
    firstName: 'Amina',
    lastName: 'Hassan',
    email: 'demo.customer.03@example.com',
    phone: '204-555-0203',
  },
  {
    key: 'c04',
    firstName: 'David',
    lastName: 'Penner',
    email: 'demo.customer.04@example.com',
    phone: '204-555-0204',
  },
  {
    key: 'c05',
    firstName: 'Jasmine',
    lastName: 'Singh',
    email: 'demo.customer.05@example.com',
    phone: '204-555-0205',
  },
  {
    key: 'c06',
    firstName: 'Robert',
    lastName: 'Bruce',
    email: 'demo.customer.06@example.com',
    phone: '204-555-0206',
  },
  {
    key: 'c07',
    firstName: 'Selam',
    lastName: 'Gebre',
    email: 'demo.customer.07@example.com',
    phone: '204-555-0207',
  },
  {
    key: 'c08',
    firstName: 'Emily',
    lastName: 'Dubois',
    email: 'demo.customer.08@example.com',
    phone: '204-555-0208',
  },
  {
    key: 'c09',
    firstName: 'Carlos',
    lastName: 'Reyes',
    email: 'demo.customer.09@example.com',
    phone: '204-555-0209',
  },
  {
    key: 'c10',
    firstName: 'Olena',
    lastName: 'Kovalenko',
    email: 'demo.customer.10@example.com',
    phone: '204-555-0210',
  },
];

const vehicles = [
  {
    key: 'v01',
    customer: 'c01',
    year: 2019,
    make: 'Honda',
    model: 'Civic',
    type: 'Sedan',
    mileage: 64200,
    plate: 'MB 1A2 B34',
    vin: '2HGFC2F59KH512345',
    color: 'Grey',
  },
  {
    key: 'v02',
    customer: 'c01',
    year: 2014,
    make: 'Ford',
    model: 'F-150',
    type: 'Pickup',
    mileage: 188400,
    plate: 'MB 7C8 D90',
    vin: null,
    color: 'White',
  },
  {
    key: 'v03',
    customer: 'c02',
    year: 2021,
    make: 'Toyota',
    model: 'RAV4',
    type: 'SUV',
    mileage: 38900,
    plate: 'MB 3E4 F56',
    vin: '2T3P1RFV5MW123456',
    color: 'Blue',
  },
  {
    key: 'v04',
    customer: 'c03',
    year: 2017,
    make: 'Hyundai',
    model: 'Elantra',
    type: 'Sedan',
    mileage: 97300,
    plate: 'MB 5G6 H78',
    vin: null,
    color: 'Silver',
  },
  {
    key: 'v05',
    customer: 'c04',
    year: 2012,
    make: 'Chevrolet',
    model: 'Silverado',
    type: 'Pickup',
    mileage: 241000,
    plate: 'MB 9J0 K12',
    vin: null,
    color: 'Black',
  },
  {
    key: 'v06',
    customer: 'c05',
    year: 2020,
    make: 'Mazda',
    model: 'CX-5',
    type: 'SUV',
    mileage: 45100,
    plate: 'MB 2L3 M45',
    vin: 'JM3KFBCM7L0123456',
    color: 'Red',
  },
  {
    key: 'v07',
    customer: 'c06',
    year: 2016,
    make: 'Subaru',
    model: 'Outback',
    type: 'Wagon',
    mileage: 132800,
    plate: 'MB 6N7 P89',
    vin: null,
    color: 'Green',
  },
  {
    key: 'v08',
    customer: 'c07',
    year: 2018,
    make: 'Kia',
    model: 'Sorento',
    type: 'SUV',
    mileage: 88700,
    plate: 'MB 0Q1 R23',
    vin: null,
    color: 'White',
  },
  {
    key: 'v09',
    customer: 'c07',
    year: 2009,
    make: 'Toyota',
    model: 'Corolla',
    type: 'Sedan',
    mileage: 263500,
    plate: 'MB 4S5 T67',
    vin: null,
    color: 'Beige',
  },
  {
    key: 'v10',
    customer: 'c08',
    year: 2022,
    make: 'Volkswagen',
    model: 'Tiguan',
    type: 'SUV',
    mileage: 21400,
    plate: 'MB 8U9 V01',
    vin: '3VV2B7AX8NM123456',
    color: 'Grey',
  },
  {
    key: 'v11',
    customer: 'c09',
    year: 2015,
    make: 'Dodge',
    model: 'Grand Caravan',
    type: 'Minivan',
    mileage: 154200,
    plate: 'MB 1W2 X34',
    vin: null,
    color: 'Blue',
  },
  {
    key: 'v12',
    customer: 'c10',
    year: 2019,
    make: 'Nissan',
    model: 'Rogue',
    type: 'SUV',
    mileage: 71900,
    plate: 'MB 5Y6 Z78',
    vin: null,
    color: 'Black',
  },
  {
    key: 'v13',
    customer: 'c04',
    year: 2023,
    make: 'Tesla',
    model: 'Model 3',
    type: 'Sedan',
    mileage: 12300,
    plate: 'MB 9A0 B12',
    vin: '5YJ3E1EA8PF123456',
    color: 'White',
  },
  {
    key: 'v14',
    customer: 'c02',
    year: 2011,
    make: 'Honda',
    model: 'CR-V',
    type: 'SUV',
    mileage: 201700,
    plate: 'MB 3C4 D56',
    vin: null,
    color: 'Silver',
  },
];

// Used only when the services table is empty. Prices in the garage currency.
const defaultServices = [
  {
    key: 'oil',
    name: 'Oil change',
    description: 'Drain and replace engine oil and filter.',
    price: 89.0,
    hours: 0.5,
  },
  {
    key: 'brakes',
    name: 'Brake pad replacement',
    description: 'Replace front or rear brake pads and inspect rotors.',
    price: 320.0,
    hours: 1.5,
  },
  {
    key: 'align',
    name: 'Wheel alignment',
    description: 'Four-wheel alignment and tire pressure check.',
    price: 129.0,
    hours: 1.0,
  },
  {
    key: 'diag',
    name: 'Engine diagnostic',
    description: 'OBD scan and written fault report.',
    price: 110.0,
    hours: 1.0,
  },
  {
    key: 'tires',
    name: 'Seasonal tire swap',
    description: 'Swap summer and winter tires, torque and pressure check.',
    price: 75.0,
    hours: 0.75,
  },
  {
    key: 'battery',
    name: 'Battery replacement',
    description: 'Test charging system and replace battery.',
    price: 245.0,
    hours: 0.5,
  },
  {
    key: 'coolant',
    name: 'Coolant flush',
    description: 'Drain, flush and refill the cooling system.',
    price: 160.0,
    hours: 1.0,
  },
  {
    key: 'inspect',
    name: 'Safety inspection',
    description: 'Manitoba safety inspection with written report.',
    price: 150.0,
    hours: 1.5,
  },
];

// Each order: vehicle, status, age in days, lines (service key, technician key, line status),
// approvals (decision, method, days ago), optional invoice/payment.
// Target states. The seed reaches them by replaying the lifecycle, because the schema
// triggers refuse shortcuts (lines only while awaiting approval, progress only 0->1->2,
// invoice only when every line is done).
const T = {
  t1: 'demo.tech1@example.com',
  t2: 'demo.tech2@example.com',
  t3: 'demo.tech3@example.com',
};

const orders = [
  // Completed and paid
  {
    vehicle: 'v03',
    status: ORDER_STATUS.COMPLETED,
    age: 27,
    lines: [
      ['oil', T.t1, 2],
      ['tires', T.t1, 2],
    ],
    approvals: [['approved', 'in_person', 27]],
    invoice: true,
    paid: true,
    note: 'Winter tires fitted. Summer set stored in the trunk.',
  },
  {
    vehicle: 'v06',
    status: ORDER_STATUS.COMPLETED,
    age: 21,
    lines: [
      ['brakes', T.t2, 2],
      ['inspect', T.t3, 2],
    ],
    approvals: [['approved', 'phone', 21]],
    invoice: true,
    paid: true,
    note: 'Rear pads at 2 mm, replaced. Passed inspection.',
  },
  // Completed, invoiced, not yet paid
  {
    vehicle: 'v10',
    status: ORDER_STATUS.COMPLETED,
    age: 4,
    lines: [
      ['diag', T.t3, 2],
      ['battery', T.t3, 2],
    ],
    approvals: [['approved', 'phone', 4]],
    invoice: true,
    paid: false,
    note: 'Battery failed load test. Replaced under warranty terms.',
  },
  // In progress
  {
    vehicle: 'v01',
    status: ORDER_STATUS.IN_PROGRESS,
    age: 2,
    lines: [
      ['oil', T.t1, 2],
      ['align', T.t2, 1],
    ],
    approvals: [['approved', 'in_person', 2]],
    note: null,
  },
  {
    vehicle: 'v05',
    status: ORDER_STATUS.IN_PROGRESS,
    age: 3,
    lines: [
      ['coolant', T.t3, 1],
      ['brakes', T.t3, 0],
    ],
    approvals: [['approved', 'phone', 3]],
    note: 'Customer reports sweet smell after long drives.',
  },
  {
    vehicle: 'v11',
    status: ORDER_STATUS.IN_PROGRESS,
    age: 1,
    lines: [['inspect', T.t2, 1]],
    approvals: [['approved', 'in_person', 1]],
    note: null,
  },
  // Approved, waiting for a technician to start
  {
    vehicle: 'v07',
    status: ORDER_STATUS.APPROVED,
    age: 1,
    lines: [
      ['tires', T.t1, 0],
      ['oil', T.t1, 0],
    ],
    approvals: [['approved', 'phone', 1]],
    note: null,
  },
  {
    vehicle: 'v12',
    status: ORDER_STATUS.APPROVED,
    age: 0,
    lines: [['diag', T.t2, 0]],
    approvals: [['approved', 'in_person', 0]],
    note: 'Check engine light, intermittent.',
  },
  // Declined first, then approved after a second call
  {
    vehicle: 'v09',
    status: ORDER_STATUS.APPROVED,
    age: 2,
    lines: [
      ['brakes', T.t3, 0],
      ['battery', T.t3, 0],
    ],
    approvals: [
      ['declined', 'phone', 2],
      ['approved', 'phone', 1],
    ],
    note: 'Customer first declined, approved after price explanation.',
  },
  // Awaiting approval
  {
    vehicle: 'v04',
    status: ORDER_STATUS.AWAITING_APPROVAL,
    age: 0,
    lines: [
      ['align', null, 0],
      ['oil', null, 0],
    ],
    approvals: [],
    note: null,
  },
  {
    vehicle: 'v13',
    status: ORDER_STATUS.AWAITING_APPROVAL,
    age: 0,
    lines: [['inspect', null, 0]],
    approvals: [],
    note: 'Pre-purchase inspection requested by buyer.',
  },
  // Declined
  {
    vehicle: 'v14',
    status: ORDER_STATUS.DECLINED,
    age: 9,
    lines: [
      ['coolant', null, 0],
      ['diag', null, 0],
    ],
    approvals: [['declined', 'in_person', 9]],
    note: 'Customer decided to sell the vehicle instead.',
  },
];

function requirePassword() {
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(
      `Set DEMO_PASSWORD (at least ${MIN_PASSWORD_LENGTH} characters) in the environment`,
    );
  }
  return password;
}

async function loadServices(connection, adminId) {
  const [current] = await connection.execute(
    'SELECT service_id, service_version_id, name, price FROM v_current_services WHERE active = 1 ORDER BY service_id',
  );
  const byKey = new Map();
  if (current.length >= defaultServices.length) {
    // Reuse the garage's own catalogue: map demo keys onto existing services in order.
    defaultServices.forEach((service, index) => byKey.set(service.key, current[index]));
    return { byKey, created: 0 };
  }
  for (const service of defaultServices) {
    const [result] = await connection.execute('INSERT INTO services () VALUES ()');
    const [version] = await connection.execute(
      `INSERT INTO service_versions (service_id, version_number, name, description, default_price, labor_hours, created_by)
       VALUES (?, 1, ?, ?, ?, ?, ?)`,
      [result.insertId, service.name, service.description, service.price, service.hours, adminId],
    );
    byKey.set(service.key, {
      service_id: result.insertId,
      service_version_id: version.insertId,
      name: service.name,
      price: service.price,
    });
  }
  return { byKey, created: defaultServices.length };
}

async function addHistory(connection, orderId, employeeId, action, details, at) {
  await connection.execute(
    'INSERT INTO order_history (order_id, employee_id, action, details, created_at) VALUES (?, ?, ?, ?, ?)',
    [orderId, employeeId, action, details ? JSON.stringify(details) : null, sql(at)],
  );
}

export async function seedDemoData(connection, { password }) {
  const [marker] = await connection.execute(
    'SELECT customer_id FROM customers WHERE email = ? LIMIT 1',
    [MARKER_EMAIL],
  );
  if (marker.length) return { created: false };

  const [admins] = await connection.execute(
    'SELECT employee_id FROM employees WHERE role_id = ? AND active = 1 ORDER BY employee_id LIMIT 1',
    [ROLES.ADMIN],
  );
  if (!admins.length) throw new Error('Seed the Admin first (npm run seed:admin)');
  const adminId = admins[0].employee_id;

  const [[garage]] = await connection.execute(
    'SELECT * FROM garage_settings WHERE settings_id = 1',
  );
  if (!garage) throw new Error('Garage settings are missing (npm run seed:admin)');

  // Employees
  const passwordHash = await hashPassword(password);
  const employeeIds = new Map();
  for (const employee of employees) {
    const [result] = await connection.execute(
      `INSERT INTO employees (email, first_name, last_name, phone, password_hash, role_id, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        employee.email,
        employee.firstName,
        employee.lastName,
        employee.phone,
        passwordHash,
        employee.roleId,
        employee.active,
        sql(daysAgo(40)),
      ],
    );
    employeeIds.set(employee.email, result.insertId);
  }
  const managerId = employeeIds.get('demo.manager@example.com');

  // Customers and vehicles
  const customerIds = new Map();
  for (const [index, customer] of customers.entries()) {
    const [result] = await connection.execute(
      'INSERT INTO customers (first_name, last_name, email, phone, created_at) VALUES (?, ?, ?, ?, ?)',
      [
        customer.firstName,
        customer.lastName,
        customer.email,
        customer.phone,
        sql(daysAgo(35 - index * 2)),
      ],
    );
    customerIds.set(customer.key, result.insertId);
  }
  const vehicleIds = new Map();
  for (const vehicle of vehicles) {
    const [result] = await connection.execute(
      `INSERT INTO vehicles (customer_id, year, make, model, vehicle_type, mileage, plate, vin, color)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        customerIds.get(vehicle.customer),
        vehicle.year,
        vehicle.make,
        vehicle.model,
        vehicle.type,
        vehicle.mileage,
        vehicle.plate,
        vehicle.vin,
        vehicle.color,
      ],
    );
    vehicleIds.set(vehicle.key, result.insertId);
  }

  // Services
  const { byKey: services, created: servicesCreated } = await loadServices(connection, adminId);

  // Orders. The schema triggers enforce the real lifecycle, so each order is replayed
  // the way the app would do it: create (awaiting approval) -> add lines -> decision ->
  // start/finish lines one step at a time -> complete -> invoice -> payment.
  const counts = { orders: 0, lines: 0, approvals: 0, invoices: 0, payments: 0 };
  for (const spec of orders) {
    const createdAt = daysAgo(spec.age, 9);
    const readyAt = new Date(createdAt.getTime() + 2 * DAY);

    const [orderResult] = await connection.execute(
      `INSERT INTO orders (vehicle_id, created_by, status, order_hash, vat_rate, currency,
                           estimated_ready_date, notes_for_customer, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        vehicleIds.get(spec.vehicle),
        managerId,
        ORDER_STATUS.AWAITING_APPROVAL,
        randomBytes(32).toString('hex'),
        garage.vat_rate,
        garage.currency,
        sql(readyAt),
        spec.note,
        sql(createdAt),
      ],
    );
    const orderId = orderResult.insertId;
    counts.orders += 1;
    await addHistory(connection, orderId, managerId, 'order_created', null, createdAt);

    // Lines are always created unstarted; the technician may already be assigned.
    const lineIds = [];
    for (const [serviceKey, techEmail] of spec.lines) {
      const service = services.get(serviceKey);
      const [line] = await connection.execute(
        `INSERT INTO order_lines (order_id, service_version_id, agreed_price, technician_id)
         VALUES (?, ?, ?, ?)`,
        [
          orderId,
          service.service_version_id,
          service.price,
          techEmail ? employeeIds.get(techEmail) : null,
        ],
      );
      lineIds.push(line.insertId);
      counts.lines += 1;
    }

    // Customer decisions, oldest first. Status follows the last decision.
    for (const [decision, method, agoDays] of spec.approvals) {
      const decidedAt = daysAgo(agoDays, 8);
      const [approval] = await connection.execute(
        'INSERT INTO order_approvals (order_id, recorded_by, decision, approval_method, decided_at) VALUES (?, ?, ?, ?, ?)',
        [orderId, managerId, decision, method, sql(decidedAt)],
      );
      counts.approvals += 1;
      const resultingStatus =
        decision === 'approved' ? ORDER_STATUS.APPROVED : ORDER_STATUS.DECLINED;
      await connection.execute('UPDATE orders SET status = ? WHERE order_id = ?', [
        resultingStatus,
        orderId,
      ]);
      await addHistory(
        connection,
        orderId,
        managerId,
        decision === 'approved' ? 'estimate_approved' : 'estimate_declined',
        {
          approval_id: approval.insertId,
          decision,
          recorded_by: managerId,
          approval_method: method,
          decided_at: decidedAt.toISOString(),
          resulting_status: resultingStatus,
        },
        decidedAt,
      );
    }

    // Technician progress, one forward step at a time (0 -> 1 -> 2), as the triggers require.
    let anyStarted = false;
    let lastDoneAt = null;
    for (const [index, [, , targetStatus]] of spec.lines.entries()) {
      if (targetStatus < LINE_STATUS.STARTED) continue;
      const startedAt = new Date(createdAt.getTime() + 3 * HOUR + index * HOUR);
      await connection.execute(
        'UPDATE order_lines SET line_status = ?, started_at = ? WHERE line_id = ?',
        [LINE_STATUS.STARTED, sql(startedAt), lineIds[index]],
      );
      anyStarted = true;
      if (targetStatus === LINE_STATUS.DONE) {
        const doneAt = new Date(startedAt.getTime() + 2 * HOUR);
        await connection.execute(
          'UPDATE order_lines SET line_status = ?, done_at = ?, technician_note = ? WHERE line_id = ?',
          [LINE_STATUS.DONE, sql(doneAt), 'Done, no issues found.', lineIds[index]],
        );
        lastDoneAt = doneAt;
      }
    }

    // Parent status is derived from the lines, as in the app.
    if (spec.status === ORDER_STATUS.COMPLETED) {
      await connection.execute(
        'UPDATE orders SET status = ?, completed_at = ? WHERE order_id = ?',
        [ORDER_STATUS.COMPLETED, sql(lastDoneAt), orderId],
      );
    } else if (anyStarted) {
      await connection.execute('UPDATE orders SET status = ? WHERE order_id = ?', [
        ORDER_STATUS.IN_PROGRESS,
        orderId,
      ]);
    }

    if (spec.invoice) {
      const vehicle = vehicles.find((item) => item.key === spec.vehicle);
      const customer = customers.find((item) => item.key === vehicle.customer);
      const issuedAt = new Date(lastDoneAt.getTime() + 1 * HOUR);
      const [invoice] = await connection.execute(
        `INSERT INTO invoices (
           order_id, invoice_number, issued_by, issued_at,
           garage_name, garage_address, garage_phone, garage_email,
           customer_first_name, customer_last_name, customer_email, customer_phone,
           vehicle_year, vehicle_make, vehicle_model, vehicle_type, vehicle_mileage,
           vehicle_plate, vehicle_vin, vehicle_color
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          `INV-${String(orderId).padStart(6, '0')}`,
          managerId,
          sql(issuedAt),
          garage.name,
          garage.address,
          garage.phone,
          garage.email,
          customer.firstName,
          customer.lastName,
          customer.email,
          customer.phone,
          vehicle.year,
          vehicle.make,
          vehicle.model,
          vehicle.type,
          vehicle.mileage,
          vehicle.plate,
          vehicle.vin,
          vehicle.color,
        ],
      );
      counts.invoices += 1;
      await addHistory(
        connection,
        orderId,
        managerId,
        'invoice_issued',
        { invoice_id: invoice.insertId },
        issuedAt,
      );

      if (spec.paid) {
        const paidAt = new Date(issuedAt.getTime() + 30 * 60 * 1000);
        await connection.execute(
          'INSERT INTO cash_payments (invoice_id, received_by, paid_at) VALUES (?, ?, ?)',
          [invoice.insertId, managerId, sql(paidAt)],
        );
        counts.payments += 1;
        await addHistory(
          connection,
          orderId,
          managerId,
          'payment_recorded',
          { invoice_id: invoice.insertId },
          paidAt,
        );
      }
    }
  }

  return {
    created: true,
    employees: employees.length,
    customers: customers.length,
    vehicles: vehicles.length,
    servicesCreated,
    ...counts,
  };
}

const runDirectly = process.argv[1] && process.argv[1].endsWith('seed-demo.js');
if (runDirectly) {
  const password = requirePassword();
  const connection = await pool.getConnection();
  try {
    await connection.query("SET time_zone = '+00:00'");
    await connection.beginTransaction();
    const result = await seedDemoData(connection, { password });
    await connection.commit();
    if (!result.created) {
      console.log('Demo data already present (marker customer exists). Nothing changed.');
    } else {
      console.log('Demo data added:', result);
      console.log(
        'Demo logins use the DEMO_PASSWORD you set. Technicians: demo.tech1@example.com, demo.tech2@example.com, demo.tech3@example.com. Manager: demo.manager@example.com.',
      );
    }
  } catch (error) {
    await connection.rollback().catch(() => {});
    console.error('Demo seed failed, nothing was written:', error.message);
    process.exitCode = 1;
  } finally {
    connection.release();
    await pool.end();
  }
}
