# Seeds

The initial Admin/settings seed is implemented at ../../scripts/seed-admin.js and reads INITIAL_ADMIN_* and garage values from backend/.env. No default passwords are provided. Fixed roles are seeded by schema.sql.

Add deterministic synthetic development fixtures when the team needs them. The development seed entry point refuses NODE_ENV=production. Keep separate local and staging databases.

## Demo data (`npm run seed:demo`)

Fills an installed database with realistic sample data so a public instance looks like a working garage: 6 employees (two deactivated), 10 customers, 14 vehicles, 12 orders in every status, approvals, invoices and payments. It is safe on production:

- Needs the Admin and garage settings from `seed:admin`; never changes them.
- Refuses to run twice (marker customer `demo.customer.01@example.com`).
- Runs in one transaction; an error writes nothing.
- Replays the real order lifecycle, so every schema trigger is exercised.
- Takes the demo password from the environment, never from the file:

```bash
read -s DEMO_PASSWORD && export DEMO_PASSWORD && npm run seed:demo && unset DEMO_PASSWORD
```

Demo logins: `demo.tech1@example.com`, `demo.tech2@example.com`, `demo.tech3@example.com` (technicians), `demo.manager@example.com` (manager). Publish at most a technician login; a manager can edit customer data.
