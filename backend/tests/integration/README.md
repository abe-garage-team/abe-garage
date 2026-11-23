# MySQL/HTTP acceptance

See ../../../docs/testing/README.md for coverage, commands, fixture isolation and owner blockers.
Run npm run test:acceptance from the repository root to require live MySQL (no silent skip).
The shared fixture creates and removes a unique test database; never point manual fixture setup
at a shared or production database. Services and technician progress are explicitly pending M2.
