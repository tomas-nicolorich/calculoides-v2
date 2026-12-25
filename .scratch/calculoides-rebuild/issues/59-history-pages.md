# History and month pages

Type: build
Status: resolved
Blocked by: 58

Build step 6. Details: [Archive and history screens](15-archive-history-screens.md) points 8 and 9 (prototype layout H), [Archive, undo and history rules](10-archive-rules.md) point 4.

## What to build

Every Member can look back at any month of the Group, including months before they joined.

## Acceptance criteria

- [x] History lists the current month first, then the past ones, each with its spending against its budget and the badge Current or To archive. The Archived badge comes with [Archive and undo](60-archive-undo.md).
- [x] Months without Expenses or Transfers say "No records" instead of "To archive", and open like any other.
- [x] A month's page shows budget, spent and unspent; "Balances so far"; the categories, which expand to each Member's figures; who pays whom; all Expenses; and all Transfers.
- [x] It uses that month's own Members, incomes, categories and amounts. Former Members appear in the months that count them.
- [x] The month selector gets the link "See all months".
- [x] Switching Group from a month's page opens the other Group's History list.
- [x] History is in the sidebar after Savings, and is a phone tab.
- [x] The permissions test covers reading History as each kind of person.

## Comments

### For Tomas to review

- A month in the list reads "€1.00 of €600.00", also when it has no records.
- An archived month has no badge yet, and its page heads the balances "Settlements". Only tests can make one until ticket 60.
- The address of a month the Group doesn't have, or of no month at all, opens the History list.
- A category on a month's page reads "€spent of €budget" and has no buttons.
- A month's page leaves out "Who pays whom" when no category is marked for it.
- The phone now has five tabs: Dashboard, Records, Savings, History, More.

### For later tickets

- The server resolves a month's results in `resultsOf` (`src/calculations/results.ts`), called by `readMonth`. Ticket 60 reads an archived month's saved rows there. Screens already show no percentage where it is null.
- Ticket 60 adds the Archived badge to `screens/history/month-status.tsx`, and Settlements to the list in `server/history.ts`.
- Since ticket 60, `history.db.test.ts` archives months with `archive()` in `test/categories.ts`, which does a real Archive.
- `fullMonth` (`server/history.ts`) holds everything of one month, records newest first. Ticket 61 can start from it.
- Since ticket 60, the made-up data has an archived month and a month without records.
