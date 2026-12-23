# "Delete all" Expenses or Transfers

Type: build
Status: ready-for-agent
Blocked by: 49, 50

Build step 4. Details: [Deleting groups, categories and "Delete all"](12-deleting.md) point 5.

## What to build

The Owner empties one Open Period of its Expenses, or of its Transfers.

## Acceptance criteria

- [ ] The Expenses page and the Transfers page each have their own button, which only the Owner sees. The permissions test covers both.
- [ ] Both dialogs name the month and how many records will go, and need `DELETE` typed before the button works.
- [ ] It deletes every record of that kind in the month on screen, whatever the filters show, and nothing in any other month.
- [ ] The button also works when the filters hide every record.
- [ ] Archived months refuse it.
