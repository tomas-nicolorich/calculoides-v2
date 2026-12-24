# Budget Categories

Type: build
Status: ready-for-agent
Blocked by: 47

Build step 4. Details: [Category restrictions and transfers](11-category-restrictions-transfers.md) points 1 to 5, [Income changes and open periods](20-income-changes-open-periods.md) point 3.

## What to build

Any Member plans the budget: they create and edit categories, choose who each one applies to, and see each Member's quota on the dashboard.

## Acceptance criteria

- [ ] A category has a name, icon, monthly amount, a list of Members with at least one selected, and "Show who owes whom", off by default.
- [ ] If all Members were selected, people who join later are added. If only some were, the selection never grows, even if everyone outside it leaves.
- [ ] A change of amount, icon, selection or "Show who owes whom" applies from the current month. A new name shows in every Open Period.
- [ ] Past Open Periods don't show a new category.
- [ ] The dashboard lists categories by amount, with how much is spent. Expanding one shows each Member's percentage, quota, spending and what is left.
- [ ] When everyone selected has left, the category stays from the next month, shows "No Members selected", keeps its amount in the budget and gives nobody a quota.
- [ ] A Member with an income of 0 appears with a quota of €0. If nobody in the Group has an income, the responsible Members have equal quotas.
- [ ] A Member of another Group can't be selected, even by calling the server directly.
- [ ] A failed save keeps the dialog open with the input and an error.
- [ ] On a past month, New Category and Edit are hidden for everyone.
- [ ] The empty state offers New Category. The permissions test covers creating and editing.
