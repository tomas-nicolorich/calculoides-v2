# Print the Monthly Plan and Report

Type: build
Status: ready-for-agent
Blocked by: 60

Build step 6. Details: [Archive, undo and history rules](10-archive-rules.md) point 7, [Archive and history screens](15-archive-history-screens.md) points 12 and 13.

## What to build

Any Member prints a month's plan before spending, or its full report once it is archived, from the browser's print window.

## Acceptance criteria

- [ ] "Print Monthly Plan" is on every month's page, the current one and months without records included. "Print Monthly Report" is on archived months only.
- [ ] Both are plain black-on-white tables with the Group, month, document name and print date at the top, also when the app is in dark mode.
- [ ] The Plan shows each Member's income, Income Percentage, quota and what is left after it, and each category's amount with one quota column per Member. It leaves out Expenses, Transfers and Amounts Owed.
- [ ] The Report adds paid and Settlement per Member, spent per category, all Expenses, all Transfers and the Amounts Owed.
- [ ] An archived month prints its saved figures, and an Open Period its latest ones.
- [ ] Long tables continue on the next page without cutting a row, and the app's navigation doesn't print.
- [ ] No dependency is added.
- [ ] The dialog for deleting a Group now suggests printing Monthly Reports first.
- [ ] Browser journey 5 archives a month, opens its Monthly Report and undoes the Archive.
