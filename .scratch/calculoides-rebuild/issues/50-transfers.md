# Transfers

Type: build
Status: ready-for-agent
Blocked by: 48

Build step 4. Details: [Category restrictions and transfers](11-category-restrictions-transfers.md) points 7 to 10, [Permissions as a whole](24-permissions.md).

## What to build

A Member moves part of a quota to another Member within a category, to match money that changed hands, and both quotas change on the dashboard.

## Acceptance criteria

- [ ] A Transfer is created from a Member's row in an expanded category, with a receiver, an amount and a date. The date follows the same rules as for Expenses.
- [ ] A Member can record only Transfers they give or receive. The Owner can record one between any two Members, including a Former Member in an Open Period that still counts them.
- [ ] Any Member of that month can receive, even from outside the category.
- [ ] A Transfer above the giver's remaining quota in that category and month is refused. Two Transfers at the same time can't exceed it together.
- [ ] A Transfer changes the quotas, the Remaining Balance and the category's figures, and never changes who a category applies to.
- [ ] Transfers can't be edited. Either Member in one, or the Owner, can delete it.
- [ ] The Transfers page shows the selected month, 25 per page, with filters for Member and category. Phones reach it through the switch in Records, and open a row with a tap, Enter or Space.
- [ ] The dashboard shows the 5 latest Transfers of the month with "View All".
- [ ] A failed Transfer keeps the dialog open with an error. Trying again can't create it twice.
- [ ] Reload works, and the permissions test covers the Transfer rows.
