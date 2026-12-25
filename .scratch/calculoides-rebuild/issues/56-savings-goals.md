# Savings Goals

Type: build
Status: resolved
Blocked by: 55

Build step 5. Details: [Savings under the period rule](21-savings-periods.md), [Permissions as a whole](24-permissions.md).

## What to build

Members set what they want to save and by which month, and see what each one should put in and whether they will make it.

## Acceptance criteria

- [x] Any Member creates and edits a goal with a name, icon, target, Current Amount and target month. Only the Owner deletes one, after a confirmation. The permissions test covers this.
- [x] The earliest target month is next month. A goal whose month has arrived can still have its other fields edited without changing the month.
- [x] Each goal shows its progress, target month, Projected Date, and whether it is On Track, how many months late it is, or that it will never finish.
- [x] Contributions follow Income Split and change when an income changes or someone leaves.
- [x] A goal whose month has arrived stays open, shows as delayed and asks for the whole remainder.
- [x] Months show correctly in any time zone.
- [x] Savings is in the sidebar and the phone tabs, with Reload, Retry and an empty state that offers the first goal. A load error and the empty state never show together.

## Comments

### For Tomas to review in 58 (2026-12-25)

**Choices that fill gaps**

- Screen words follow the glossary where the old app differed: "Current Amount" (was "Saved So Far"), "Monthly Contributions" (was "Monthly Allocation"), "Projected Date" (was "Projected Completion"), and "Savings Goal" wherever the old app said "Goal".
- A reached goal shows "Reached", a full green meter, "—" as its Projected Date and €0 Contributions.
- "Never" shows only when every Contribution is customised to €0, which no screen can do before 57.
- A new goal that is sent again after a lost answer saves over the one that is there, as a new Expense or category does.
- A save that moves the Target Date to a month that has arrived, which only happens when the month turns while the dialog is open, says "The Target Date has to be after December 2026, so this wasn't saved." (with the Current Period's month).
- An Edit that doesn't change the Target Date leaves the stored one alone. The other fields are all saved as the dialog has them (last save wins).
- Percentages on a card count current Members only, so they can differ from the dashboard's in a month someone left.
- On phones a card shows each Member's initials and hides the name, as the old app did.
- Savings has no month selector. The month chosen elsewhere stays in the address.

To try it, run `bun run db:seed`, log in as Ada and open Savings in Example flat. A database seeded before gets the three goals too.

### For later tickets (2026-12-25)

- `src/server/savings.ts` creates, edits, deletes and lists goals. Goal writes hold the Group (`changeGroup`), not a month. `editGoal` takes `targetMonth: null` for a Target Date the form didn't touch.
- 57: `listGoals` gives each goal's customised rows as `customised`. `viewOf` in `src/screens/savings/goal-view.ts` turns a goal into the card's rows, total and forecast, and `contributions.tsx` shows the rows.
- 57: `customiseSofa` in `scripts/seed-goals.ts` writes to the database directly. Use the new save there.
- 57: journey 4 goes in `e2e/savings.spec.ts`, which has the helpers for a Group with a goal.
- Shared parts added: `ui/amount-field.tsx`, `ui/month-field.tsx` and `ui/picker-field.tsx`.
