# Expenses

Type: build
Status: resolved
Blocked by: 48

Build step 4. Details: [What a period is](05-what-a-period-is.md) points 2, 3, 7 and 8, [Permissions as a whole](24-permissions.md), [Lost features to bring back](19-lost-features.md) point 2.

## What to build

A Member records what they paid from the dashboard or the Expenses page, finds it again, and sees the dashboard's figures change.

## Acceptance criteria

- [x] An Expense has a description, an amount above 0, a date, a category and a payer. Any category can be chosen, including one that isn't the payer's.
- [x] Future dates are refused. The date starts at today in Madrid, or at the last day of a past month on screen.
- [x] The Expense counts in the month of its date. Changing the date moves it to that month, if that month is open.
- [x] Members add, edit and delete only Expenses they paid. The Owner does it for anyone, and can change who paid, including a Former Member in an Open Period that still counts them.
- [x] The Expenses page shows the selected month, 25 per page, with filters for Member, category and dates. Dates search across months.
- [x] "Total" and the count cover every match, not only the visible page.
- [x] The dashboard has a quick add, the 5 latest Expenses of the month with "View All", and "See expenses" in each expanded category, which opens the filtered list.
- [x] On phones, Records opens on Expenses, a row opens with a tap, Enter or Space, and Delete is in the edit dialog.
- [x] An empty month offers to add the first Expense. Filters without results say so and offer "Clear filters".
- [x] Trying again after a lost connection can't create the Expense twice.
- [x] If the month was archived or the Expense deleted meanwhile, the dialog says why, disables Save and keeps the text.
- [x] Reload works, and the permissions test covers the Expense rows.

## Comments

### For Tomas to review in 55 (2026-12-25)

**Choices that fill gaps**

- Changing the month clears every filter, not only the dates.
- While dates are set, the month selector reads "By date". With an archived month on screen, "Add Expense" stays hidden even then.
- A link that filters, like "See expenses", opens with the filters showing.
- A date in an archived month says "{Month Year} is archived, so nothing in it can change." under the field and disables Save.
- While the month of the date loads, the dialog shows a placeholder where Category and Paid By go. If it can't be loaded, it shows only the message with Retry. The Member and category filters do the same.
- Deleting an Expense someone else already deleted counts as done.
- Sending a new Expense again after a lost answer saves what was sent last.
- A Former Member reads "(Former)" in the list and "(Former Member)" in "Paid By".
- "Cancel" on the delete question goes back to the edit form when you came from it.
- The dashboard's empty card says "No recent expenses" and "Add your first expense", as in the old app. The Expenses page says "No expenses in {Month Year}." and "Add Expense".
- The date picker has no arrow-key movement between days, like the old one. Tab and Enter work.
- On phones, the dashboard and the Expenses page have extra room at the bottom, so the round add button doesn't cover the last row.

To try it, run `bun run db:seed`, log in as Ada and open the Expenses page of "Example flat". Last month has more than one page of them.

### For later tickets (2026-12-25)

**Shared with Transfers (50)**

- `src/screens/records/`: `RecordsScreen`, `useRecordsView` and `RecordsLoad` (the page frame), the filters and their address (`record-search.ts`), `record-date.ts` (where a date starts and its limits), `RecentList` and `RecentSkeleton` (the dashboard card), `PhoneRow` and `RecordMemberName`.
- `src/screens/ui/`: `date-field.tsx`, `pagination.tsx`, `row-menu.tsx`, `add-button.tsx`.
- `src/server/`: `writeRecord` (holds the months of a record's old and new dates), `recordMembers`, `recordChoices`, `pageOf`.
- `ownerOrNamed` in `permissions.ts` allows the Owner or a Member named on the record.
- Tests: `test/record-rows.ts` (permission rows), `ownTransaction` in `test/locks.ts` (a write that lands while another waits), `categoryInDatabase` in `e2e/months.ts`.

**Left for 50:** the Transfers sidebar row (`shell/group-rows.tsx`), the switch inside Records, and marking the phone's Records tab on Transfers too. `RecentList` types `page` as the Expenses route only.
