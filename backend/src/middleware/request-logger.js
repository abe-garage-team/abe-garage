import { env } from '../config/env.js';
import { logInfo } from '../utils/log.js';

// One line per finished request. Production writes the JSON shape from log.js;
// development writes a readable, colored line. Neither prints bodies, headers,
// cookie values or tokens — only ids, a yes/no for the session cookie, and timing.

const COLOR = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
};

function statusColor(statusCode) {
  if (statusCode >= 500) return COLOR.red;
  if (statusCode >= 400) return COLOR.yellow;
  return COLOR.green;
}

function routeOf(req) {
  // public-tracking sets req.logRoute so the bearer hash in the URL is never logged
  return req.logRoute || (req.originalUrl ? req.originalUrl.split('?')[0] : undefined);
}

function cookieChange(req, res, hadCookie) {
  const name = env.auth.cookieName;
  const header = res.getHeader('set-cookie');
  const setCookie = Array.isArray(header) ? header.join('\n') : String(header ?? '');
  if (!setCookie.includes(`${name}=`)) return hadCookie ? 'cookie' : 'no cookie';
  if (setCookie.includes(`${name}=;`)) return `${hadCookie ? 'cookie' : 'no cookie'} → cleared`;
  return hadCookie ? 'cookie → refreshed' : 'no cookie → set';
}

export function requestLogger(req, res, next) {
  const startedAt = process.hrtime.bigint();
  const hadCookie = Boolean(req.cookies?.[env.auth.cookieName]);

  res.on('finish', () => {
    const durationMs = Math.round(Number(process.hrtime.bigint() - startedAt) / 1e6);
    const fields = {
      event: 'request',
      request_id: req.id,
      method: req.method,
      route: routeOf(req),
      status_code: res.statusCode,
      employee_id: req.user?.employee_id ?? null,
      session_id: req.user?.session_id ?? null,
      duration_ms: durationMs,
    };

    if (env.nodeEnv !== 'development') {
      logInfo(fields);
      return;
    }

    const who = req.user
      ? `emp ${req.user.employee_id} role ${req.user.role_id} session ${req.user.session_id}`
      : 'anonymous';
    const time = new Date().toISOString().slice(11, 23);
    console.log(
      `${COLOR.dim}${time}${COLOR.reset} ` +
        `${COLOR.bold}${String(req.method).padEnd(6)}${COLOR.reset}` +
        `${String(fields.route).padEnd(34)} ` +
        `${statusColor(res.statusCode)}${res.statusCode}${COLOR.reset} ` +
        `${String(durationMs + 'ms').padEnd(7)} ` +
        `${COLOR.cyan}${who}${COLOR.reset}  ` +
        `${COLOR.magenta}${cookieChange(req, res, hadCookie)}${COLOR.reset}  ` +
        `${COLOR.dim}req ${String(req.id).slice(0, 8)}${COLOR.reset}`,
    );
  });

  next();
}
