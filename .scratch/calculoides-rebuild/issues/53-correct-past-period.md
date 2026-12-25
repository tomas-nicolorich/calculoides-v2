# Correct a past Open Period

Type: build
Status: resolved
Blocked by: 48

Build step 4. Details: [Income changes and open periods](20-income-changes-open-periods.md) point 5.

## What to build

The Owner fixes an income or a category's amount in a past month that isn't archived yet, without changing any other month.

## Acceptance criteria

- [x] With a past Open Period selected, the Owner can correct any Member's income, including a Former Member's in a month that counts them.
- [x] Each category has "Correct amount" for the Owner in place of Edit and Delete.
- [x] The correction changes that month only. The months before and after it, the current one included, keep their figures.
- [x] The dialog names the month that will change.
- [x] Other Members see neither action, and archived months refuse both. The permissions test covers this.

## Comments

### For Tomas to review in 55 (2026-12-25)

**Choices that fill gaps**

- "Correct incomes" is the pencil on the Income Overview card. It opens a dialog called "Correct incomes for November 2026" with the same rows and checks as the current month's form, and "Save Correction".
- "Correct amount" sits where Edit is in the open category. Its dialog holds only the amount.
- Both dialogs say that only that month changes. Saving with nothing changed just closes them.
- Delete doesn't exist yet, so "in place of Delete" is for 51 to keep.

To try it, run `bun run db:seed`, log in as Ada, open a Group, add an income or category, and pick an earlier month. A new seed has only the current month, so an earlier one has to be added in the database, or wait for the month to end.

### For later tickets (2026-12-25)

- `useMonth` gives `state`: `current`, `past-open` or `archived`. It is `null` for a past month until the Group's months are known.
- The server side is `src/server/corrections.ts`. Its actions are `correct-income` and `correct-amount`.
- 51: keep Delete and "Keep category" inside the `isCurrent` check of `category-actions.tsx`.
- Permission rows: `Row` and `MonthFlat` are in `test/flat.ts`. The flat of `test/month-rows.ts` now has a past month, `pastMonth`, and `test/correction-rows.ts` is an example of rows that use it.
- `screens/categories/amount-field.tsx` is the amount field of both category dialogs.
