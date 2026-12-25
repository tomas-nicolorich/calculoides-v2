# Print the Monthly Plan and Report

Type: build
Status: resolved
Blocked by: 60

Build step 6. Details: [Archive, undo and history rules](10-archive-rules.md) point 7, [Archive and history screens](15-archive-history-screens.md) points 12 and 13.

## What to build

Any Member prints a month's plan before spending, or its full report once it is archived, from the browser's print window.

## Acceptance criteria

- [x] "Print Monthly Plan" is on every month's page, the current one and months without records included. "Print Monthly Report" is on archived months only.
- [x] Both are plain black-on-white tables with the Group, month, document name and print date at the top, also when the app is in dark mode.
- [x] The Plan shows each Member's income, Income Percentage, quota and what is left after it, and each category's amount with one quota column per Member. It leaves out Expenses, Transfers and Amounts Owed.
- [x] The Report adds paid and Settlement per Member, spent per category, all Expenses, all Transfers and the Amounts Owed.
- [x] An archived month prints its saved figures, and an Open Period its latest ones.
- [x] Long tables continue on the next page without cutting a row, and the app's navigation doesn't print.
- [x] No dependency is added.
- [x] The dialog for deleting a Group now suggests printing Monthly Reports first.
- [x] Browser journey 5 archives a month, opens its Monthly Report and undoes the Archive.

## Comments

### The Print buttons

- A button loads the month again, reads "Preparing…" and then prints what came back.
- If the Archive was undone meanwhile, "Print Monthly Report" prints nothing and the page says the month is open again.
- If the load fails, the document prints what the page holds, with "Couldn't refresh. These figures may be out of date." at its top.

### Printing from the browser's own menu

- **A month's page** gives the document alone: the Monthly Report if the month is archived, and the Monthly Plan if not. After a Print button on that page, the menu repeats that button's document. The date is the day of printing. The menu loads nothing: it prints what the page holds, with the "Couldn't refresh" line after a failed load.
- **Every other screen** prints as it looks, in light colours, without the sidebar, the phone's bars or an open dialog. Buttons stay, portrait paper gets the phone layout, and a paged list prints the page shown.

### For Tomas to review

- With many Members, the quota columns go on in further tables under the same categories: 5 Members to a table in the Plan, 4 in the Report.
- The Report puts Amounts Owed after Budget Categories, by sender in the order they joined. It leaves them out when no category is marked, and says "Nobody owes anything" when all is even.
- Expenses and Transfers are oldest first, and read "None" when there are none. Members, categories and Expenses have a Total row.
- A Former Member reads "Sam (Former)", except in the heading of their quota column.
- Paper size is left to the print window. Its own headers and footers, and the PDF's file name ("Calculoides"), are the browser's.
- Amounts from about €10 million wrap onto a second line.
- Only Chromium was checked, with PDFs from Playwright's `page.pdf()`. Firefox, Safari, phone browsers and a real printer were not.

### For later tickets

- The documents are in `src/screens/history/documents/`, their figures in `src/calculations/documents.ts`.
- `dark:` classes and the `.dark` colours apply to screens only. Browser tests print with `print()` in `e2e/printing.ts`, and fail or hold loads with `e2e/loads.ts`.
- The month's read (`fullMonth`) gives the Group's name, so a month's page needs no load of the Group.
