# Tests and CI

Type: grilling
Label: wayfinder:grilling
Status: open

## Question

Which old tests carry over, what runs end to end, and is anything needed beyond the checks in `bun run deploy`?

The repo has no remote, so it has no hosted CI. [Local, preview and production environments](22-environments.md) covers what a deploy checks. Decide how to test the rules, including the calculations and [the permissions](24-permissions.md), and which tests need a real Postgres.
