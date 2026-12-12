# Security policy

## Reporting a vulnerability

Please do not open a public issue. Use **Security → Report a vulnerability** on this
repository to send a private report. Include the affected file or endpoint, steps to
reproduce, and the impact.

Please test against your own Supabase project, not a live deployment: orders there
belong to real customers and kitchens.

## Scope

Only the `main` branch is supported. Issues of particular interest:

- Reading customer names or phone numbers without the right role
- Gaining or keeping a staff role that was not granted
- Ordering at a price other than the one in the database

The README lists [known limitations](README.md#known-limitations), which do not need a report.
