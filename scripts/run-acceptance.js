import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const result = spawnSync(
  process.execPath,
  ['--test', 'backend/tests/integration/invoice-issuance.test.js'],
  {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_INTEGRATION: 'true' },
  },
);
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
