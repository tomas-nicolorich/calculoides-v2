# Savings calculations

Type: build
Status: resolved
Blocked by: 35

Build step 2, tests only. Spec: "Calculations" in [the spec](../spec.md). Details: [Savings under the period rule](21-savings-periods.md), [Tests and CI](27-tests-ci.md) points 1 and 2.

## What to build

Pure functions that work out a Savings Goal's Contributions, Projected Date and status from calendar months.

## Acceptance criteria

- [x] In December, a goal that needs €1,000 more by June asks for €200 a month and has May as its Projected Date.
- [x] The monthly total rounds up: €100 over 3 months asks for €33.34.
- [x] Contributions add up to the monthly total. Leftover cents go one each to different Members, starting with whoever lost most to rounding.
- [x] If every Member has an income of 0, Income Split divides equally.
- [x] With no full month left, Income Split asks for the whole remainder in one Contribution.
- [x] Customised Contributions replace the calculated ones, and the rest stay as calculated.
- [x] A goal is On Track when its Projected Date is the target month or earlier. Otherwise it gives the number of months late, or "never" when nothing is being saved.
- [x] A goal that is already reached asks for nothing.
- [x] The savings ceiling compares a Member's Contributions to all goals together with their Remaining Balance.
- [x] The old repo's projection and Income Split tests are carried over, rewritten for these rules.

## Comments

### For later tickets (2026-12-24)

**Savings** (`src/calculations/savings.ts`, 56 and 57)

- `goalFigures(goal, members, currentMonth)` gives one goal's Contributions and forecast. `members` are those who haven't left, so leave out a Member who left this month, although their quotas still count in the Current Period.
- `goal.customised` holds the stored customised Contributions. For the calculated amounts, as after "Reset to Income Split", pass it without them.
- Income Split uses the incomes, so a Contribution can differ a little from the Income Percentage shown next to it.
- A forecast's `status` is `reached`, `never`, `on-track` or `late`. `reached` has no Projected Date, and every Contribution is then 0, customised ones too.
- A very small customised amount can put the Projected Date past the year 9999, which `new Date(text)` can't read.
- `membersOverCeiling(contributionsOfEveryGoal, currentPeriod)` takes each goal's `contributions` and the whole Current Period. A Member with a negative Remaining Balance is over even when they save nothing.
- The functions don't check that a target month is next month or later.
