# Comparison script

Type: build
Status: resolved
Blocked by: 63

Build step 7. Details: [Migration, switch and rollback](18-migration-switch.md) point 8.

## What to build

One script compares the new database with the old one after an import and says whether the switch may go on. It is built and tested on made-up data.

## Acceptance criteria

- [x] It compares Members, incomes, category amounts, and each Savings Goal's target, Current Amount and Contributions, to the cent.
- [x] It compares each Member's Budget Quotas with the old `develop` calculation, run without Transfers and with Tomas's answers about restricted categories. Where no Member responsible for a category has an income, it expects equal quotas instead of the old €0.
- [x] Contributions are compared under the new rounding rules, so intended differences from the old app aren't reported as errors. Customised amounts must match exactly.
- [x] It names every difference and ends with a clear pass or stop.
- [x] Tests change one figure of each kind after an import, and the script finds each one.
- [x] It lists what the import skipped, so Tomas can check it.
- [x] It only reads from both databases.

## Comments

All of this ran on made-up data on the local Postgres. The expected quotas are a new calculation in `scripts/compare/old-quotas.ts`. It gave the same result as a copy of the old app's `calculateCategoryBalances` in all 291,078 random cases where someone had an income.

### For Tomas to review (2026-12-25)

Choices made where the ticket and the spec say nothing. Each one needs Tomas's yes or no.

**What it compares beyond the first criterion**

- Target Dates, who each category is for, emails, names, confirmed emails, password hashes, Owners, join dates, the names and icons of Groups, categories and Savings Goals, and that "Show who owes whom" is off.
- Every row in both directions, so a row that only the new database has stops the switch. It also stops on any Expense or Transfer, a Former Member, an Ending Category, an archived Period, and a Group without exactly one Period.
- Sessions, login attempts, verification links and Invitations are not looked at, because a login or a tried email adds them.

**Passwords**

- A hash that has become scrypt passes and is listed as changed since the import, because Tomas logs in during the rehearsal. It cannot check that the new hash is of the same password.
- Any other change stops the switch, as does a password that a User without one got through a reset.

**Figures**

- **Contributions:** the new rules run on each database's amounts and the results must be equal, with no tolerance. The old app's default Contributions are never worked out, because they differ by design.
- **Month:** it uses each Group's only Period, whatever month it is now, and prints it under "Periods compared". Check that it is the month of the import.
- **Answers:** it reads the same file as the import and stops on a missing or unknown answer. A changed answer shows as a difference.

**Running it**

- `bun run compare` reads `.env.import` as the import does, so run it right after. Anything a Member changes in between is a difference.
- The last line begins with `PASS` or `STOP`, and only `PASS` exits with 0.

### For later tickets (2026-12-25)

- **Rehearsal (65):** run `bun run compare` after `bun run import`, before anyone but Tomas logs in. Not tried: the real role counting the old `expenses`, `transfers`, `settlements` and `invitations` with `row_security = off`.
- **Switch (66):** a `STOP` means resume the old app. The new database then has to be emptied before the next import.
- `scripts/import/run.ts` runs both scripts, so a fix to how they connect or stop goes there.
