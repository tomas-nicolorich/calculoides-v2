# Archive and undo

Type: build
Status: resolved
Blocked by: 59

Build step 6. Details: [Archive, undo and history rules](10-archive-rules.md), [Archive and history screens](15-archive-history-screens.md) points 6, 7, 10 and 11, [Error and loading behaviour](26-error-loading.md) point 13.

## What to build

The Owner closes a month that has ended, everyone sees its final Settlements, and the Owner can reopen it at any time.

## Acceptance criteria

- [x] The Owner can archive any month that has ended in Madrid, in any order. The current month has no Archive button, and the server refuses it.
- [x] The dialog shows each Member's paid amount, quota and Settlement, the number and total of Expenses, and the number of Transfers. It says that records can't change afterwards and that the Archive can be undone.
- [x] The Archive uses the data at the moment of confirming, and saves the results listed in the spec.
- [x] An archived month shows its saved results, even if a calculation changes later. A test proves this by altering the calculation's result.
- [x] A Settlement reads as an amount over or under quota. On desktop, History shows them in the list, with the Archived badge.
- [x] Every way of changing an archived month is refused, for the Owner too, naming the month. Tests cover records, corrections, deletes and moving a record's date into it.
- [x] Undo is on the month's page and in the message right after archiving. Its dialog says that Settlements are deleted, records stay, and printed reports may no longer match.
- [x] After an undo, the month has its own incomes, Members, categories and amounts, whatever changed since. Archiving it again without changes gives the same Settlements.
- [x] On the current month, the dashboard, Expenses and Transfers show a notice with the past months to archive and a "Review" button for each. Members who aren't the Owner read that the Owner can archive them. Months without records aren't listed.
- [x] Viewing an archived month on those screens shows a bar with a link to its History page, and the Add buttons disappear.
- [x] The permissions test covers archiving and undoing.

## Comments

### For Tomas to review

- "Undo" in the message after archiving opens the same dialog as "Undo Archive". The message stays until you press "Dismiss" or leave the page. Only the Owner gets "Undo" in it. Nothing announces an undo.
- If the reload after an Archive or an undo fails, the badge, the buttons and the message still say what was done. The figures stay as before, under "Couldn't refresh", and no Monthly Report is offered until a load succeeds.
- The Owner can also archive an ended month without records, from its page. The notice never lists it.
- The notice lists the oldest month first, and "Review" adds the year when it isn't this one.
- The Archive dialog loads the month's figures again as it opens. "Archive" stays disabled if that load fails.
- History shows Settlements on desktop only.
- A category in an archived month shows no quota percentage, because the Archive doesn't save it.
- `bun run db:seed` now archives the month two back and leaves the one before it empty. A database that already has the month two back gets neither.

### For later tickets

- `readMonth` returns an archived month's saved results (`src/periods/saved-results.ts`), so `fullMonth` does too. Ticket 61 can print from it.
- `archive()` in `test/categories.ts` does a real Archive. Browser tests use `e2e/archiving.ts`, and `e2e/flat-with-history.ts` makes a Group with past months.
