# Archive and undo

Type: build
Status: ready-for-agent
Blocked by: 59

Build step 6. Details: [Archive, undo and history rules](10-archive-rules.md), [Archive and history screens](15-archive-history-screens.md) points 6, 7, 10 and 11, [Error and loading behaviour](26-error-loading.md) point 13.

## What to build

The Owner closes a month that has ended, everyone sees its final Settlements, and the Owner can reopen it at any time.

## Acceptance criteria

- [ ] The Owner can archive any month that has ended in Madrid, in any order. The current month has no Archive button, and the server refuses it.
- [ ] The dialog shows each Member's paid amount, quota and Settlement, the number and total of Expenses, and the number of Transfers. It says that records can't change afterwards and that the Archive can be undone.
- [ ] The Archive uses the data at the moment of confirming, and saves the results listed in the spec.
- [ ] An archived month shows its saved results, even if a calculation changes later. A test proves this by altering the calculation's result.
- [ ] A Settlement reads as an amount over or under quota. On desktop, History shows them in the list, with the Archived badge.
- [ ] Every way of changing an archived month is refused, for the Owner too, naming the month. Tests cover records, corrections, deletes and moving a record's date into it.
- [ ] Undo is on the month's page and in the message right after archiving. Its dialog says that Settlements are deleted, records stay, and printed reports may no longer match.
- [ ] After an undo, the month has its own incomes, Members, categories and amounts, whatever changed since. Archiving it again without changes gives the same Settlements.
- [ ] On the current month, the dashboard, Expenses and Transfers show a notice with the past months to archive and a "Review" button for each. Members who aren't the Owner read that the Owner can archive them. Months without records aren't listed.
- [ ] Viewing an archived month on those screens shows a bar with a link to its History page, and the Add buttons disappear.
- [ ] The permissions test covers archiving and undoing.
