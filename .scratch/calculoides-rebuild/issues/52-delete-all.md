# "Delete all" Expenses or Transfers

Type: build
Status: resolved
Blocked by: 49, 50

Build step 4. Details: [Deleting groups, categories and "Delete all"](12-deleting.md) point 5.

## What to build

The Owner empties one Open Period of its Expenses, or of its Transfers.

## Acceptance criteria

- [x] The Expenses page and the Transfers page each have their own button, which only the Owner sees. The permissions test covers both.
- [x] Both dialogs name the month and how many records will go, and need `DELETE` typed before the button works.
- [x] It deletes every record of that kind in the month on screen, whatever the filters show, and nothing in any other month.
- [x] The button also works when the filters hide every record.
- [x] Archived months refuse it.

## Comments

### For Tomas to review in 55 (2026-12-25)

**Choices that fill gaps**

- While dates are set on the Expenses page, "Delete All" is hidden: the list searches across months, so no month is on screen to empty. The Member and category filters keep it. The other way would be to keep it then too, and empty the month that was on screen before the dates.
- The button is disabled when the month has no record of that kind.
- For a single record the dialog says "This deletes 1 Expense of December 2026, ...", not "all 1 Expenses".
- "Type DELETE to confirm" is the label of the field, right under the rest of the text.
- The count is read when the dialog opens. The delete takes whatever the month holds when it is confirmed, including a record someone added meanwhile.
- It deletes records only. A category that is ending stays until the month ends, even with its records gone.

To try it, run `bun run db:seed`, log in as Ada and open the Expenses page of "Example flat". The seed won't put back what you delete.

### For later tickets (2026-12-25)

- `deleteAll` in `src/server/delete-all.ts` empties a month of its Expenses or Transfers. Its action is `delete-all-records`.
- The button is `src/screens/records/delete-all.tsx` and its dialog `delete-all-dialog.tsx`.
