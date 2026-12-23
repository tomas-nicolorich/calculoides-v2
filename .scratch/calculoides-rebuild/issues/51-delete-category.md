# Delete a Budget Category

Type: build
Status: ready-for-agent
Blocked by: 49, 50

Build step 4. Details: [Deleting groups, categories and "Delete all"](12-deleting.md) points 3 and 4.

## What to build

The Owner deletes a category without losing the records in it.

## Acceptance criteria

- [ ] Only the Owner sees Delete and "Keep category", and only for the current month. The permissions test covers both.
- [ ] Without records in the current month, the category leaves that month at once.
- [ ] With records there, it becomes an Ending Category. The dashboard marks it, it still accepts Expenses and Transfers until the month ends, and the next month doesn't have it.
- [ ] "Keep category" undoes this until the month ends.
- [ ] Past Open Periods keep the category, its quotas and its records, and still accept new ones. Archived months don't change.
- [ ] The confirmation says which of the two cases applies.
- [ ] A new category can reuse the name.
- [ ] A record added while the delete dialog is open is never lost.
