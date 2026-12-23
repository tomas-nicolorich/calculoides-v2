# Tests and CI

Type: grilling
Label: wayfinder:grilling
Status: open

## Question

Which old tests carry over, what runs end to end, and is anything needed beyond the checks in `bun run deploy`?

The repo has no remote, so it has no hosted CI. [Local, preview and production environments](22-environments.md) covers what a deploy checks. Decide how to test the rules, including the calculations and [the permissions](24-permissions.md), and which tests need a real Postgres.

[Old feature specs](25-old-feature-specs.md) left these to decide here:

- **Income Split's rounding:** €100 over 3 months rounds down to €33.33 a month, so the Projected Date lands one month later than [Savings under the period rule](21-savings-periods.md) intends. Decide whether the monthly total rounds up.
- **Cents that don't divide evenly:** the old code gives all of Income Split's leftover cents to the Member with the highest income, so an amount can differ from its percentage by several cents. The old spec promises one cent.
- **Tests to include:** signing out leaves no cached data, and leaving a Group deletes the Member's customised Contributions. The database doesn't delete them by itself, because Former Members keep their row.
