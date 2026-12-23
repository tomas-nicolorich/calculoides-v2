# Savings calculations

Type: build
Status: ready-for-agent
Blocked by: 35

Build step 2, tests only. Spec: "Calculations" in [the spec](../spec.md). Details: [Savings under the period rule](21-savings-periods.md), [Tests and CI](27-tests-ci.md) points 1 and 2.

## What to build

Pure functions that work out a Savings Goal's Contributions, Projected Date and status from calendar months.

## Acceptance criteria

- [ ] In December, a goal that needs €1,000 more by June asks for €200 a month and has May as its Projected Date.
- [ ] The monthly total rounds up: €100 over 3 months asks for €33.34.
- [ ] Contributions add up to the monthly total. Leftover cents go one each to different Members, starting with whoever lost most to rounding.
- [ ] If every Member has an income of 0, Income Split divides equally.
- [ ] With no full month left, Income Split asks for the whole remainder in one Contribution.
- [ ] Customised Contributions replace the calculated ones, and the rest stay as calculated.
- [ ] A goal is On Track when its Projected Date is the target month or earlier. Otherwise it gives the number of months late, or "never" when nothing is being saved.
- [ ] A goal that is already reached asks for nothing.
- [ ] The savings ceiling compares a Member's Contributions to all goals together with their Remaining Balance.
- [ ] The old repo's projection and Income Split tests are carried over, rewritten for these rules.
