# Quotas and Settlements

Type: build
Status: resolved
Blocked by: 33

Build step 2, tests only. Spec: "Calculations" in [the spec](../spec.md). Details: [Category restrictions and transfers](11-category-restrictions-transfers.md).

## What to build

Pure functions in whole cents that work out each Member's Income Percentage, Budget Quotas, Remaining Balance and Settlement for one Period.

## Acceptance criteria

- [x] Income Percentages have one decimal and add up to exactly 100.0.
- [x] A category's Budget Quotas add up to exactly its amount. Leftover cents go to whoever lost most to rounding, then the higher income, then the lower ID. The order of the input never changes the result.
- [x] A category for a Member Subset splits only among those Members.
- [x] A Member with an income of 0 has a quota of €0. If all responsible Members have an income of 0, they have equal quotas (changed by Tomas on 2026-12-24). If none is selected, nobody has a quota.
- [x] Transfers lower the giver's quota and raise the receiver's, including a receiver outside the category. A quota can become negative after a change of selection.
- [x] A payer outside the category has a quota of €0, and their Expense counts in the category's total.
- [x] A Settlement is total paid minus total quota after Transfers. Remaining Balance is income minus total quota after Transfers.
- [x] The old repo's tests for quotas, rounding and Transfers are carried over, rewritten in cents.

## Comments

### For later tickets (2026-12-24)

**Figures** (`src/calculations/period.ts`)

- `memberFigures(period)` gives each Member's Income Percentage, paid, quota, Settlement and Remaining Balance. `categoryFigures(category, period)` gives one category's spent, paid and quotas after Transfers. `budgetQuotas(category, members)` gives the quotas before Transfers, for the Archive and the Monthly Plan.
- A `Period` holds every Member of that month, including those leaving in it. A category's `appliesTo` is `'everyone'` or the IDs of its Member Subset.
- Results are Maps by Member ID with every Member in them. Their order means nothing, so sort before showing them.
- "Nobody has a quota" means that every value of `budgetQuotas` is 0. Transfers can still leave quotas in `categoryFigures`.
- `incomePercentages` gives equal shares when nobody has an income. For the percentages inside one category, pass it only the responsible Members.
- Percentages are numbers with one decimal. To add them up exactly, add tenths.

**Splitting and rounding** (36, 37)

- `splitByWeight(total, members, weightOf)` in `split.ts` splits any whole total by largest remainder, with the spec's tie rule. A weight can be negative if the weights add up to more than 0. `splitByIncome(total, members)` uses it to split by income, or equally when none of those Members has one.
- Other rounding, such as rounding up, goes into `src/money/money.ts` next to `roundedDownShare`.
- Fallow rejects an exported type that nothing imports, so export a type of `period.ts` when you first import it.
