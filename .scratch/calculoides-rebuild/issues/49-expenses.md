# Expenses

Type: build
Status: ready-for-agent
Blocked by: 48

Build step 4. Details: [What a period is](05-what-a-period-is.md) points 2, 3, 7 and 8, [Permissions as a whole](24-permissions.md), [Lost features to bring back](19-lost-features.md) point 2.

## What to build

A Member records what they paid from the dashboard or the Expenses page, finds it again, and sees the dashboard's figures change.

## Acceptance criteria

- [ ] An Expense has a description, an amount above 0, a date, a category and a payer. Any category can be chosen, including one that isn't the payer's.
- [ ] Future dates are refused. The date starts at today in Madrid, or at the last day of a past month on screen.
- [ ] The Expense counts in the month of its date. Changing the date moves it to that month, if that month is open.
- [ ] Members add, edit and delete only Expenses they paid. The Owner does it for anyone, and can change who paid, including a Former Member in an Open Period that still counts them.
- [ ] The Expenses page shows the selected month, 25 per page, with filters for Member, category and dates. Dates search across months.
- [ ] "Total" and the count cover every match, not only the visible page.
- [ ] The dashboard has a quick add, the 5 latest Expenses of the month with "View All", and "See expenses" in each expanded category, which opens the filtered list.
- [ ] On phones, Records opens on Expenses, a row opens with a tap, Enter or Space, and Delete is in the edit dialog.
- [ ] An empty month offers to add the first Expense. Filters without results say so and offer "Clear filters".
- [ ] Trying again after a lost connection can't create the Expense twice.
- [ ] If the month was archived or the Expense deleted meanwhile, the dialog says why, disables Save and keeps the text.
- [ ] Reload works, and the permissions test covers the Expense rows.
