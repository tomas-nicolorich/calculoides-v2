# Delete a Budget Category

Type: build
Status: resolved
Blocked by: 49, 50

Build step 4. Details: [Deleting groups, categories and "Delete all"](12-deleting.md) points 3 and 4.

## What to build

The Owner deletes a category without losing the records in it.

## Acceptance criteria

- [x] Only the Owner sees Delete and "Keep category", and only for the current month. The permissions test covers both.
- [x] Without records in the current month, the category leaves that month at once.
- [x] With records there, it becomes an Ending Category. The dashboard marks it, it still accepts Expenses and Transfers until the month ends, and the next month doesn't have it.
- [x] "Keep category" undoes this until the month ends.
- [x] Past Open Periods keep the category, its quotas and its records, and still accept new ones. Archived months don't change.
- [x] The confirmation says which of the two cases applies.
- [x] A new category can reuse the name.
- [x] A record added while the delete dialog is open is never lost.

## Comments

### For Tomas to review in 55 (2026-12-25)

**Choices that fill gaps**

- A record that reaches the server after its category has already left the month is refused: "That month doesn't have this category. Choose another one." The dialog keeps what was typed. A record that gets there first makes the category an Ending Category.
- The confirmation is worded from what the month holds as the dialog opens. The server decides again when you confirm. So if the last record is deleted while the dialog is open, a dialog that said "stays until December ends" removes the category at once, with no "Keep category".
- A Delete or "Keep category" that arrives after the month has ended changes nothing and says, for example, "December has ended, so "Gym" wasn't kept. You can add a new category." The dashboard behind moves to the new month, and the message stays.
- "Keep category" acts at once. A dialog comes up only if it didn't work.
- An Ending Category whose records are all deleted still stays until the month ends.
- Deleting a category someone else already deleted counts as done.

To try it, run `bun run db:seed`, log in as Ada, open "Example flat", open a category and press Delete. A new category without an Expense shows the other case.

### For later tickets (2026-12-25)

- The server side is `src/server/category-deletion.ts`. Its actions are `delete-category` and `keep-category`. A category that left at once keeps its `categories` row, with no `period_categories` rows from that month on.
- The keyed part of `dashboard-page.tsx` is keyed by the month in the address, so a dialog inside it stays while its month ends. One that reads figures must read those of the month it opened in, as `OpenedCategoryDialog` in `budget-categories.tsx` does.
- `useSave` treats an `ended` answer as final.
- Tests: `test/category-deletion.ts` and `test/deletion-records.ts`.
