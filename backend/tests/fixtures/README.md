# Acceptance fixtures

The shared integration suite creates its own random database and synthetic rows in code.
It seeds staff for all roles plus inactive accounts, versioned services, customers, vehicles,
orders and payment boundary cases, then adds 1000 orders for list measurements. Cleanup removes
only the validated generated schema. No database dumps or real customer/staff data are required.
See ../../../docs/testing/README.md for commands and coverage limitations.
