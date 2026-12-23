# Correct a past Open Period

Type: build
Status: ready-for-agent
Blocked by: 48

Build step 4. Details: [Income changes and open periods](20-income-changes-open-periods.md) point 5.

## What to build

The Owner fixes an income or a category's amount in a past month that isn't archived yet, without changing any other month.

## Acceptance criteria

- [ ] With a past Open Period selected, the Owner can correct any Member's income, including a Former Member's in a month that counts them.
- [ ] Each category has "Correct amount" for the Owner in place of Edit and Delete.
- [ ] The correction changes that month only. The months before and after it, the current one included, keep their figures.
- [ ] The dialog names the month that will change.
- [ ] Other Members see neither action, and archived months refuse both. The permissions test covers this.
