# Budget Categories

Type: build
Status: resolved
Blocked by: 47

Build step 4. Details: [Category restrictions and transfers](11-category-restrictions-transfers.md) points 1 to 5, [Income changes and open periods](20-income-changes-open-periods.md) point 3.

## What to build

Any Member plans the budget: they create and edit categories, choose who each one applies to, and see each Member's quota on the dashboard.

## Acceptance criteria

- [x] A category has a name, icon, monthly amount, a list of Members with at least one selected, and "Show who owes whom", off by default.
- [x] If all Members were selected, people who join later are added. If only some were, the selection never grows, even if everyone outside it leaves.
- [x] A change of amount, icon, selection or "Show who owes whom" applies from the current month. A new name shows in every Open Period.
- [x] Past Open Periods don't show a new category.
- [x] The dashboard lists categories by amount, with how much is spent. Expanding one shows each Member's percentage, quota, spending and what is left.
- [x] When everyone selected has left, the category stays from the next month, shows "No Members selected", keeps its amount in the budget and gives nobody a quota.
- [x] A Member with an income of 0 appears with a quota of €0. If no responsible Member has an income, they have equal quotas.
- [x] A Member of another Group can't be selected, even by calling the server directly.
- [x] A failed save keeps the dialog open with the input and an error.
- [x] On a past month, New Category and Edit are hidden for everyone.
- [x] The empty state offers New Category. The permissions test covers creating and editing.

## Comments

### For Tomas to review in 55 (2026-12-25)

**Choices that fill gaps**

- Editing a category leaves its Members as saved unless you press one of their buttons. So changing the amount of a Member Subset never turns it into "everyone", even when everyone left in the Group is in it. Once you press a button, "all on" means everyone. A line under the buttons says which it will be.
- Turning every button on means everyone. That also includes someone who left this month, who still counts in it, even in a new category or one they weren't in.
- The server keeps a list of Members as a Member Subset, even one that names everyone left in the Group, so a dialog opened before someone left can't widen it.
- A save that arrives after the month has ended changes nothing and says "December has ended, so this wasn't saved."
- A Former Member who is in a category stays in it until the month ends. The dialog names them under the buttons.
- An open category lists every Member of the month. Those it doesn't apply to show "Not included" instead of a percentage.
- An amount of €0 is allowed, and two categories can have the same name.
- A save writes the name to past Open Periods only when the name changed, so a month whose Archive is undone keeps its own name.
- The bar colours are as in the old app: green under 80%, amber up to 100%, red over.
- The Edit dialog says "Changes apply from this month on."

To try it, run `bun run db:seed`, log in as Ada and open "Example flat", which has four categories. "Car" is for a Member Subset and "Rent" shows who owes whom.

### For later tickets (2026-12-25)

**The expanded category** (`src/screens/categories/`)

- `category-row.tsx` holds what an open row shows. `category-header.tsx` has the badges, `category-quotas.tsx` one tile per Member.
- 50: the Transfer button goes in `MemberQuota`, beside the quota.
- 49, 51, 53: actions are buttons in `category-actions.tsx`. It returns nothing on a past month, so "See expenses" (49) and "Correct amount" (53) have to move out of that check.
- 51 and 53 are for the Owner: `budget.role` says who is looking.

**Data and server**

- The month's budget (`monthBudgetQuery`) has each category's name, icon, amount, `appliesTo`, `showsAmountsOwed` and `isEnding`. `src/screens/month/queries.ts` exports the `Budget`, `Category`, `Member` and `MonthState` types.
- `useOpening` (`src/screens/use-opening.ts`) opens a dialog that starts afresh each time. `src/screens/member-names.ts` gives a Member's first name and the "(Former Member)" label.
- A change to one category takes a `CategoryInMonth` (`src/server/month-access.ts`).
- `categoryLines(category, budget)` (`src/calculations/category.ts`) gives each Member's quota after Transfers, spending and what is left.
- `src/server/categories.ts` writes categories. Its `deleted` outcome disables Save on any screen that uses `useSave`.
- `writeAsMember` takes `holdsEveryMonth` for a change that reaches past Open Periods.
- Permission rows go in `test/month-rows.ts`, whose flat has one category. `test/categories.ts` and `e2e/months.ts` (`monthBefore`) set up tests.

**Shared parts:** `ui/category-icon.tsx` and `ui/icon-picker.tsx` (goals use the same icons), `ui/progress-meter.tsx`.
