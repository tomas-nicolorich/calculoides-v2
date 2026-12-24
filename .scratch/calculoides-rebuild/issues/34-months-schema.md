# Months and the full schema

Type: build
Status: resolved
Blocked by: 33

Build step 2, tests only. Spec: "Data model" and "Which month a change applies to" in [the spec](../spec.md). Details: [Data model](17-data-model.md), [What a period is](05-what-a-period-is.md).

## What to build

Every Group always has a Period for each month up to the current one, and no change can reach an archived month.

## Acceptance criteria

- [x] The Drizzle schema matches `assets/schema.sql`: every table, key, constraint, index and calculated column.
- [x] The first request in a new month copies the month before: Members with incomes, and categories with name, icon, amount, selection and "Show who owes whom". Former Members and Ending Categories are left out.
- [x] A Group that nobody opened for several months gets every skipped month, with the right figures.
- [x] Two first requests at the same time create the month once.
- [x] The current month follows Madrid, including at midnight and at the clock changes. Tests set today's date.
- [x] Every write to a Period goes through one function that locks it and refuses an archived one, naming the month. A test runs an Archive and a new Expense at the same time.
- [x] Future dates are refused.
- [x] Tests show that the database refuses the invalid cases listed in the data model ticket.
- [x] Deleting a Group in the documented order leaves nothing behind.

## Comments

### For later tickets (2026-12-24)

**Writing**

- `writeToPeriods(groupId, dates, write)` in `src/periods/write.ts` is the only way to write to a Period. Pass every date the change touches (a month is its first day; a moved record has two). Check permissions, and read whatever decides the write, inside `write` with its transaction. Writes to one Group run one at a time.
- It locks the Group's row `for share`, and then, in a second statement, every Period from the earliest given month on, oldest first. Until the write ends, no month can be created and the Group can't be deleted. Only the given months have to exist and be open. `write` must not change the Group's own row, or two writes deadlock.
- It returns `written`, `archived`, `missing` (before the Group's first Period) or `future`, with the month. Server functions return this to the screen, because `errorForBrowser` hides thrown messages.
- A change that applies from the Current Period on writes `month >= that month`, because a new month can start between choosing the date and getting the locks. Every month it then finds is locked.
- Undo (60) writes to an archived Period, which `writeToPeriods` refuses. Add it in `src/periods`, with the same locks in the same order.

**Months**

- Call `createMissingPeriods` (`src/periods/create.ts`) before reading a Group's Period. `myGroups` and `openGroup` do.
- Deleting a Group (44) has to lock its `groups` row `for update` before anything else, or it can deadlock with month creation and with writes.

**Tests**

- `test/groups.ts` makes a Group with Members and categories, and reads a month back. `test/locks.ts` makes two transactions overlap.
- `src/database/schema.db.test.ts` compares the migrations with `assets/schema.sql`, so change both together.
