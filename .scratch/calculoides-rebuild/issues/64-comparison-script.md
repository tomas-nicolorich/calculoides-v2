# Comparison script

Type: build
Status: ready-for-agent
Blocked by: 63

Build step 7. Details: [Migration, switch and rollback](18-migration-switch.md) point 8.

## What to build

One script compares the new database with the old one after an import and says whether the switch may go on. It is built and tested on made-up data.

## Acceptance criteria

- [ ] It compares Members, incomes, category amounts, and each Savings Goal's target, Current Amount and Contributions, to the cent.
- [ ] It compares each Member's Budget Quotas with the old `develop` calculation, run without Transfers and with Tomas's answers about restricted categories. Where no Member responsible for a category has an income, it expects equal quotas instead of the old €0.
- [ ] Contributions are compared under the new rounding rules, so intended differences from the old app aren't reported as errors. Customised amounts must match exactly.
- [ ] It names every difference and ends with a clear pass or stop.
- [ ] Tests change one figure of each kind after an import, and the script finds each one.
- [ ] It lists what the import skipped, so Tomas can check it.
- [ ] It only reads from both databases.
