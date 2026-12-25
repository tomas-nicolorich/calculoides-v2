# Transfers

Type: build
Status: resolved
Blocked by: 48

Build step 4. Details: [Category restrictions and transfers](11-category-restrictions-transfers.md) points 7 to 10, [Permissions as a whole](24-permissions.md).

## What to build

A Member moves part of a quota to another Member within a category, to match money that changed hands, and both quotas change on the dashboard.

## Acceptance criteria

- [x] A Transfer is created from a Member's row in an expanded category, with a receiver, an amount and a date. The date follows the same rules as for Expenses.
- [x] A Member can record only Transfers they give or receive. The Owner can record one between any two Members, including a Former Member in an Open Period that still counts them.
- [x] Any Member of that month can receive, even from outside the category.
- [x] A Transfer above the giver's remaining quota in that category and month is refused. Two Transfers at the same time can't exceed it together.
- [x] A Transfer changes the quotas, the Remaining Balance and the category's figures, and never changes who a category applies to.
- [x] Transfers can't be edited. Either Member in one, or the Owner, can delete it.
- [x] The Transfers page shows the selected month, 25 per page, with filters for Member and category. Phones reach it through the switch in Records, and open a row with a tap, Enter or Space.
- [x] The dashboard shows the 5 latest Transfers of the month with "View All".
- [x] A failed Transfer keeps the dialog open with an error. Trying again can't create it twice.
- [x] Reload works, and the permissions test covers the Transfer rows.

## Comments

### For Tomas to review in 55 (2026-12-25)

**Two rules that disagree**

- [Permissions](24-permissions.md) point 1 says only the Owner can delete records in a Former Member's name. This ticket says either Member in a Transfer can delete it. I followed this ticket: a current Member can delete a Transfer they had with someone who has since left. Only the Owner can record one with a Former Member.

**Choices that fill gaps**

- "Remaining quota" is the giver's quota after earlier Transfers, as in ticket 11 point 9. What they have already spent doesn't lower the limit.
- "Send Transfer" stays enabled for an amount over the limit, and the server refuses it. The dialog says how much the giver can give.
- While the month of the date loads, the dialog shows a placeholder where From and To go. If it can't be loaded, it shows only the message with Retry.
- Sending the same Transfer again after a lost answer counts as done. If something was changed before trying again, the dialog says what was saved and asks to delete it and record it again.
- Deleting a Transfer someone else already deleted counts as done.
- A Member's row has the Transfer button only if their quota is above €0, the month isn't archived and there is someone you can name with them.
- An empty month says "No transfers in {Month Year}." and, unless archived, "To record one, open a category on the dashboard."
- The filters sit in a card of their own, as in the old app.
- On phones, the rows of an open category show first names, because the Transfer button left no room for the whole name.
- The button reads "Saving…" while it works, not the old "Processing...".

To try it, run `bun run db:seed`, log in as Ada, open "Example flat", open a category and use the arrows button on a Member's row. Its Transfers page has one already.

### For later tickets (2026-12-25)

- **51:** `transfers` rows now exist, so a category with Transfers can become an Ending Category.
- **52:** the Transfers page has no "Delete All" yet. `RecordsScreen` takes it in its `actions` slot. `TransferPage.count` is the filtered count, so "is there anything to delete" needs its own.
- **54:** `createTransfer` in `src/server/transfers.ts` is the only way to record one. The dashboard's cards are in `dashboard/summary-cards.tsx`.
- Shared by Expenses and Transfers, in `src/screens/records/`: `record-fields.tsx`, `record-list.tsx`, `record-refusal.ts`, `use-record-month.ts`, `records-header.tsx`. In `src/server/`: `readPage`.
- Tests: `withRecords` in `test/record-rows.ts`, `e2e/records-in-database.ts` for many rows or other Members' records.
