import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contracts = JSON.parse(fs.readFileSync(path.join(root, 'docs/api/contracts.json'), 'utf8'));
const manifest = JSON.parse(
  fs.readFileSync(path.join(root, 'scripts/scaffold-manifest.json'), 'utf8'),
);
const coverage = [];
const folders = [];
for (const endpoint of manifest.endpoints) {
  const contract = contracts.endpoints.find((item) => item.task_id === endpoint.task_id);
  const { default: router } = await import(
    pathToFileURL(path.join(root, endpoint.route_file)).href
  );
  const registered = router.stack.some(
    (layer) =>
      layer.route?.path === endpoint.local_path &&
      layer.route.methods[endpoint.method.toLowerCase()],
  );
  coverage.push({
    task_id: endpoint.task_id,
    owner: contract.owner,
    priority: contract.priority,
    method: endpoint.method,
    path: endpoint.path,
    registered,
    acceptance: registered
      ? 'Owner verification required; registration alone does not prove correctness'
      : 'Blocked: endpoint not implemented',
  });
  const url = '{{base_url}}' + endpoint.path.replace(/^\/api/, '').replace(/:([a-z_]+)/g, '{{$1}}');
  const request = {
    method: endpoint.method,
    header: [{ key: 'Origin', value: '{{frontend_origin}}' }],
    url,
  };
  if (contract.request) {
    const body = { ...contract.request };
    for (const key of Object.keys(body)) {
      if (key.endsWith('_id')) body[key] = '{{' + key + '}}';
      if (key === 'token') body[key] = '{{reset_token}}';
      if (key === 'estimated_ready_date') body[key] = '{{estimated_ready_date}}';
    }
    if (endpoint.task_id === 'BE-004') {
      body.email = '{{admin_email}}';
      body.password = '{{admin_password}}';
    }
    if (body.lines)
      body.lines = body.lines.map((line) => ({ ...line, service_id: '{{service_id}}' }));
    request.header.push({ key: 'Content-Type', value: 'application/json' });
    // Numeric ID placeholders must remain JSON numbers after variable substitution.
    request.body = {
      mode: 'raw',
      raw: JSON.stringify(body, null, 2).replace(/"\{\{([a-z_]+_id)\}\}"/g, '{{$1}}'),
      options: { raw: { language: 'json' } },
    };
  }
  const success = {
    name: 'Success (' + contract.success_status + ')',
    request,
    description:
      'Use the documented fixture prerequisites. ' +
      (registered ? 'Registered endpoint.' : 'BLOCKED: endpoint not implemented.'),
    event: [
      {
        listen: 'test',
        script: {
          type: 'text/javascript',
          exec: [
            `pm.test('Expected success', () => pm.expect(pm.response.code).to.eql(${contract.success_status}));`,
            "pm.test('Shared response envelope', () => { const body=pm.response.json(); pm.expect(body).to.have.property('status'); pm.expect(body).to.have.property('message'); pm.expect(body).to.have.property('data'); });",
          ],
        },
      },
    ],
  };
  const cases = [success];
  if (
    contract.access.includes('Manager') ||
    contract.access.includes('Admin') ||
    contract.authentication === 'session cookie'
  ) {
    cases.push({
      name: 'No session (401)',
      request: { ...request, auth: { type: 'noauth' } },
      protocolProfileBehavior: { disableCookies: true },
      description: 'Run without a session cookie. Cookie jar disabled for this negative request.',
      event: [
        {
          listen: 'test',
          script: {
            type: 'text/javascript',
            exec: ["pm.test('Missing session rejected', () => pm.response.to.have.status(401));"],
          },
        },
      ],
    });
    cases.push({
      name: 'Wrong role (403)',
      request,
      description:
        'MANUAL: log in as a role prohibited by this task before running. Restore your office login afterward.',
      event: [
        {
          listen: 'test',
          script: {
            type: 'text/javascript',
            exec: ["pm.test('Wrong role rejected', () => pm.response.to.have.status(403));"],
          },
        },
      ],
    });
  }
  if (endpoint.task_id === 'BE-044')
    cases.push({
      name: 'Unknown private link (404)',
      request: { method: 'GET', url: '{{base_url}}/public/orders/' + '0'.repeat(64) },
      event: [
        {
          listen: 'test',
          script: {
            type: 'text/javascript',
            exec: ["pm.test('Unknown link rejected', () => pm.response.to.have.status(404));"],
          },
        },
      ],
    });
  folders.push({
    name: endpoint.task_id + ' ' + endpoint.method + ' ' + endpoint.path,
    item: cases.filter((item) => {
      if (endpoint.task_id === 'BE-004b' && item.name !== 'Success (200)') return false;
      if (
        item.name === 'Wrong role (403)' &&
        !['Manager or Admin', 'Admin', 'Technician'].includes(contract.access)
      )
        return false;
      return true;
    }),
  });
}
const blocked = coverage.filter((item) => !item.registered);
const report = {
  meaning: 'Registration inventory, not a passing acceptance certificate',
  endpoints: coverage,
  blocked_tasks: blocked.map((item) => item.task_id),
};
if (process.argv.includes('--write')) {
  fs.writeFileSync(
    path.join(root, 'docs/testing/acceptance-coverage.json'),
    JSON.stringify(report, null, 2) + '\n',
  );
  const variables = [
    'order_id',
    'vehicle_id',
    'customer_id',
    'service_id',
    'employee_id',
    'line_id',
  ].map((key) => ({ key, value: '1' }));
  variables.push(
    { key: 'order_hash', value: '0'.repeat(64) },
    { key: 'reset_token', value: 'paste-local-test-token' },
    { key: 'estimated_ready_date', value: '' },
  );
  const collection = {
    info: {
      name: 'Abe Garage acceptance cases',
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
      description:
        'Fixture-driven manual cases generated from contracts. Do not run all folders blindly: successful mutations change local fixture state, wrong-role cases require a role switch, and pending endpoints intentionally fail. Use a disposable local database. Never export real cookies/tokens.',
    },
    variable: variables,
    event: [
      {
        listen: 'prerequest',
        script: {
          type: 'text/javascript',
          exec: [
            "pm.variables.set('estimated_ready_date', new Date(Date.now()+86400000).toISOString());",
          ],
        },
      },
    ],
    item: folders,
  };
  fs.writeFileSync(
    path.join(root, 'postman/Abe-Garage.acceptance.postman_collection.json'),
    JSON.stringify(collection, null, 2) + '\n',
  );
}
console.log(
  JSON.stringify(
    {
      registered: coverage.length - blocked.length,
      total: coverage.length,
      blocked: blocked.map((item) => ({ task_id: item.task_id, owner: item.owner })),
    },
    null,
    2,
  ),
);
if (process.argv.includes('--release') && blocked.some((item) => item.priority.includes('Must'))) {
  console.error(
    'Release acceptance blocked: required endpoints remain unimplemented. See docs/testing/README.md for additional workflow gaps.',
  );
  process.exitCode = 1;
}
