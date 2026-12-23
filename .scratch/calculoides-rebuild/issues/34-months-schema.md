# Months and the full schema

Type: build
Status: ready-for-agent
Blocked by: 33

Build step 2, tests only. Spec: "Data model" and "Which month a change applies to" in [the spec](../spec.md). Details: [Data model](17-data-model.md), [What a period is](05-what-a-period-is.md).

## What to build

Every Group always has a Period for each month up to the current one, and no change can reach an archived month.

## Acceptance criteria

- [ ] The Drizzle schema matches `assets/schema.sql`: every table, key, constraint, index and calculated column.
- [ ] The first request in a new month copies the month before: Members with incomes, and categories with name, icon, amount, selection and "Show who owes whom". Former Members and Ending Categories are left out.
- [ ] A Group that nobody opened for several months gets every skipped month, with the right figures.
- [ ] Two first requests at the same time create the month once.
- [ ] The current month follows Madrid, including at midnight and at the clock changes. Tests set today's date.
- [ ] Every write to a Period goes through one function that locks it and refuses an archived one, naming the month. A test runs an Archive and a new Expense at the same time.
- [ ] Future dates are refused.
- [ ] Tests show that the database refuses the invalid cases listed in the data model ticket.
- [ ] Deleting a Group in the documented order leaves nothing behind.
