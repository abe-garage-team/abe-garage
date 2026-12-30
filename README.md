# Abe Garage

A garage management system for a car-service business: customers, vehicles, work orders, technician jobs, invoices and a customer tracking page — built by a four-person team and deployed end to end on AWS.

**Live:** https://garage.hanadev.dev · **API health:** https://garage.hanadev.dev/api/health · **45 endpoints**, all behind a CI gate.

![Abe Garage home page](docs/screenshots/home.png)

## Try it

The live instance carries sample data (`npm run seed:demo`). Sign in as a technician to see the job board:

- URL: https://garage.hanadev.dev/login
- Email: `demo.tech1@example.com`
- Password: `garage-demo-winnipeg-2027`

The technician can start and finish their own jobs and nothing else. Manager and admin accounts are private. The data is sample data and is reset from time to time.

## How it is deployed

| Part                    | Where                                          | Notes                                                                                                                          |
| ----------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Frontend (React + Vite) | Nginx on the same EC2 instance                 | Static `frontend/dist`; unknown paths fall back to `index.html` for React Router                                               |
| API (Node 22 + Express) | pm2 on the same instance, port 5000            | Nginx proxies `/api/` with `X-Forwarded-*` headers; `TRUST_PROXY=1` so rate limits see real client IPs                         |
| Database (MySQL 8.4)    | Same instance, `abe@localhost` only            | 2 GB swap and a low-memory config (`innodb_buffer_pool_size=128M`, `performance_schema=OFF`, `skip-log-bin`) for a 1 GB server |
| TLS                     | Let's Encrypt via certbot                      | Auto-renews; HTTP redirects to HTTPS; HSTS on                                                                                  |
| Mail                    | Gmail SMTP (app password)                      | Password-reset links only; `MAIL_ADAPTER=smtp` is required in production                                                       |
| Firewall                | AWS security group + ufw                       | Ports 80 and 443 open; SSH only from known addresses                                                                           |
| Host                    | AWS EC2 t3.micro, Ohio (us-east-2), Elastic IP | Free-plan account; pm2 is registered with systemd so the API survives reboots                                                  |

The step-by-step runbook, including the problems met on the way (OOM kill, binlog and triggers, server tokens), is in [docs/deployment/README.md](docs/deployment/README.md).

## Security in one screen

Six layers, each in one place in the code (`backend/src/middleware`, `backend/src/shared`):

1. **The door** — per-email and per-IP rate limits stored in MySQL (`auth_rate_limits`), draft-7 `RateLimit` headers; a trusted-origin check refuses cross-site writes.
2. **Headers** — Helmet, `x-powered-by` off, 256 kB body limit, CORS locked to one origin, `Cache-Control: no-store` on auth responses, `server_tokens off` in Nginx.
3. **Identity** — server-side sessions; the browser holds an opaque signed token in an `__Host-` cookie (HttpOnly, Secure, SameSite=Lax); the database stores only its SHA-256. Idle 8 h, absolute 24 h, 3 devices per employee.
4. **Authorization** — `authenticate` then `hasRole` on the router for every protected route; managers see technicians as name + role only.
5. **Data** — scrypt password hashing with a dummy-hash timing pad, `express-validator` on every input, parameterised SQL, one error handler that never returns a stack trace.
6. **Memory** — `auth_events` audit table and a request logger (`request_id`, route, status, employee, duration).

Verified on the live site, December 22, 2026:

| The session cookie                                                             | The 11th login attempt                                                         |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| ![__Host-abe_session cookie: HttpOnly and Secure](docs/screenshots/cookie.png) | ![429 Too Many Requests with Retry-After](docs/screenshots/rate-limit-429.png) |

The full design, with the alternatives considered, is in [docs/api/AUTH-DESIGN.md](docs/api/AUTH-DESIGN.md).

## Stack

- React 18 and Vite
- Node.js 22 and Express
- MySQL 8.0.16 or later
- npm workspaces

## First-time setup

Use the Node version in `.nvmrc` and have MySQL 8 running locally. From the repository root:

```powershell
npm ci
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Open `backend/.env` and set `DB_USER` and `DB_PASSWORD` to your MySQL login. Everything else already has a development value. Then:

```powershell
npm run db:setup
npm run dev
```

`db:setup` creates the `abe_garage` database if it is missing, loads `backend/db/schema.sql`, applies pending migrations, seeds the Admin from `INITIAL_ADMIN_*`, and adds development fixtures (a manager, two technicians, three customers, four vehicles, four services). Running it again is safe; it skips what already exists. Use `npm run db:setup -- --no-fixtures` for an empty garage.

The frontend runs at `http://localhost:5173`; the API runs at `http://localhost:5000/api`.

## Testing the API with Postman

1. Import `postman/Abe-Garage.postman_collection.json` and `postman/local.environment.example.json`, then select the "Abe Garage local" environment.
2. Send **Auth → Login**. Postman stores the session cookie; every other request now works.
3. Add your own module's requests to the collection and run them before opening a PR.

Development logins (all with password `Password123!`): `admin@abegarage.com`, `manager@abegarage.com`, `tech1@abegarage.com`, `tech2@abegarage.com`.

## Commands

| Command                                            | What it does                                                                               |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `npm run dev`                                      | API on :5000 and frontend on :5173, both with reload                                       |
| `npm run check`                                    | Structure, OpenAPI sync, lint, format, tests and frontend build; must be green before a PR |
| `npm run db:setup`                                 | Local one-command database setup with fixtures (development only)                          |
| `npm run db:migrate:status` / `npm run db:migrate` | Show, then apply pending migrations                                                        |
| `npm run seed:admin`                               | Create the first Admin from `INITIAL_ADMIN_*`                                              |
| `npm run generate:openapi`                         | Regenerate `docs/api/openapi.json` from `contracts.json`                                   |
| `npm start`                                        | Run the API for production (`backend/index.js`)                                            |

## Environment variables

All variables live in `backend/.env` (`backend/.env.example` has development defaults). The ones a
developer touches:

| Variable                                                                                              | Purpose                                                                              |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `DB_USER`, `DB_PASSWORD`, `DB_PORT`                                                                   | Your local MySQL login                                                               |
| `AUTH_TOKEN_PEPPER`                                                                                   | Secret used to sign session cookies and hash rate-limit keys (32+ characters)        |
| `SESSION_TTL_HOURS`, `SESSION_UPDATE_AGE_HOURS`, `SESSION_ABSOLUTE_HOURS`, `SESSION_MAX_PER_EMPLOYEE` | Session lifetime rules (8 h idle, 1 h refresh window, 24 h absolute, 3 per employee) |
| `FRONTEND_URL`, `CORS_ORIGIN`                                                                         | The frontend origin; CSRF origin check and CORS use them                             |
| `MAIL_ADAPTER`                                                                                        | `fake` logs emails to the console in development; `smtp` sends them                  |
| `INITIAL_ADMIN_*`, `GARAGE_*`                                                                         | Values for the first Admin and the settings row                                      |
| `INSTALL_ENABLED`, `INSTALL_SECRET`                                                                   | The one-time install endpoint; keep disabled locally                                 |

The full list with production values is in [docs/deployment/README.md](docs/deployment/README.md).

## API endpoints by task

All routes are under `/api`. Specs live in `docs/api/<module>/`.

| Task            | Method and path                                                                               | Who                                         |
| --------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------- |
| BE-004          | `POST /auth/login`, `POST /auth/logout`                                                       | anyone / logged in                          |
| BE-005, BE-006  | `POST /auth/forgot-password`, `POST /auth/reset-password`                                     | anyone                                      |
| BE-007          | `PATCH /auth/password`                                                                        | logged in                                   |
| BE-008          | `GET /profile`                                                                                | logged in                                   |
| BE-009 – BE-012 | `POST /employees`, `GET /employees`, `GET /employees/:id`, `PATCH /employees/:id`             | Admin (Manager may list active technicians) |
| BE-013          | `GET /roles`                                                                                  | Admin                                       |
| BE-014, BE-015  | `GET /settings`, `PATCH /settings`                                                            | Admin                                       |
| BE-016 – BE-019 | `/customers`, `/customers/:id`, `/customers/:id/vehicles`                                     | staff                                       |
| BE-020 – BE-024 | `/vehicles`, `/vehicles/:id`, `/vehicles/:id/orders`                                          | staff                                       |
| BE-029 – BE-034 | `/orders`, `/orders/:id`, `/orders/:id/lines`, `/orders/:id/approval`, `/orders/:id/estimate` | staff                                       |
| BE-047, BE-048  | `POST /install` (one-time, `X-Setup-Key`), `GET /health`                                      | operator / anyone                           |

Every response is `{ status, message, data }`; errors add `code`. Logged-in means a valid
`abe_session` cookie; the frontend sends it with `credentials: 'include'`.

## Quality checks

```powershell
npm run check
```

This verifies project structure, API-contract/OpenAPI synchronization, linting, formatting, backend/frontend tests, and the frontend production build. For database changes after the first setup, use `npm run db:migrate:status` before `npm run db:migrate`.

## Team conventions

- [`docs/api/contracts.json`](docs/api/contracts.json) is the machine-readable API source of truth. Generate [`docs/api/openapi.json`](docs/api/openapi.json) with `npm run generate:openapi`; do not edit it manually.
- Add future database changes as reviewed, numbered files in [`backend/db/migrations`](backend/db/migrations/README.md). Never modify an applied migration or re-run the baseline schema over an existing database.
- Keep React pages/components inside `frontend/src/features/<domain>` and API wrappers in `frontend/src/services/<domain>.service.js`. Components must not call `fetch()` directly.
- Read [CONTRIBUTING.md](CONTRIBUTING.md), [the team guide](docs/TEAM-GUIDE.md), and [the database design](docs/database/README.md) before implementing a feature.

## Deployment

[docs/deployment/README.md](docs/deployment/README.md) is the runbook: environment, first install (CLI or `POST /api/install`), health checks, verification, later releases and rollback.

## Status

All 45 endpoints and the frontend pages are implemented, tested in CI and running in production at https://garage.hanadev.dev. Open items are tracked as small pull requests: `auth_events` retention, `npm audit` in CI, and documentation of the deployment runbook from the live install.

## Team

Built by Hana Berhe (team lead; authentication, sessions and rate limiting, employees and settings, CI gate, deployment), Dawit Mahabaw (customers, vehicles, services, technician jobs), Daniya Asefa (orders, most of the frontend) and Yeab (project scaffolding, billing, tracking, dashboard, Gmail password reset).
