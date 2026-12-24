# Amounts Owed calculation

Type: build
Status: resolved
Blocked by: 35

Build step 2, tests only. Spec: "Calculations" in [the spec](../spec.md). Details: [Who pays whom](23-who-pays-whom.md).

## What to build

A pure function that takes a Period's marked categories and says who should send how much to whom.

## Acceptance criteria

- [x] The worked example in the spec gives B → A €316 and C → A €324.
- [x] When a category is under budget, every part shrinks in proportion to what was spent.
- [x] When it is over budget, the extra stays with whoever paid, shared in proportion to what each paid. Nobody owes more than their quotas.
- [x] Transfers change the parts, and a negative quota is handled.
- [x] Former Members count in the month they left.
- [x] Categories that aren't marked, have no Members selected, or where nobody has a quota are skipped. A category with an amount of €0 doesn't cause an error.
- [x] What is sent equals what is received to the cent, whatever the rounding.
- [x] The number of payments is as small as possible, and the same input always gives the same payments.

## Comments

### For later tickets (2026-12-24)

**`amountsOwed(period)`** (`src/calculations/amounts-owed.ts`)

- It takes the `Period` of `period.ts` with `showsAmountsOwed` on each category (the column `shows_amounts_owed`). Pass every category and every Member of the month: it filters by itself.
- It returns `{ senderId, receiverId, amount }`, one per pair, sorted by sender and then receiver. The screen puts the viewer's own first.
- An empty result covers both "nothing marked" and "everything even", so the screen checks the marks to decide whether to hide the section.
- "Nobody has a quota" means before Transfers. Such a category is skipped even if Transfers left quotas in it, though Settlements still count them. That includes a category with an amount of €0 (confirmed by Tomas on 2026-12-24).
- Under budget, a Transfer's effect shrinks with the parts, and with nothing spent it has none.
- The payments are the fewest possible up to 20 Members who owe or are owed. Above that they are fewer than those Members, but not always the fewest.
