# Step 2 review: data and calculations

Type: review
Status: ready-for-human
Blocked by: 34, 36, 37

## What to build

Tomas reviews the data model and the calculations before any screen depends on them. An agent prepares the results; Tomas deploys and decides.

## Acceptance criteria

- [x] Fallow's mutation testing has run on the calculations. Each surviving change has a new test or a written reason.
- [x] Tomas has a short list of worked examples, with the inputs and results of each calculation, to check by hand.
- [ ] Tomas has run `bun run deploy`, and the new migrations worked in production.
- [ ] Tomas approves step 2.

## Worked examples

The app's own functions produced every result on 2026-12-24. A, B and C are Members.

**1. Income Percentages and Budget Quotas.** Incomes: A €2,000, B €1,750, C €1,750. Groceries: €250.50.

| | A | B | C | Total |
|---|---|---|---|---|
| Income Percentage | 36.4% | 31.8% | 31.8% | 100.0% |
| Budget Quota | €91.09 | €79.71 | €79.70 | €250.50 |

The quotas come from the incomes, not from the rounded percentages.

**2. A whole month.** Incomes: A €2,000, B €1,000, C €1,000. Groceries: €400 for everyone. Car: €90 for A and B only. C gives A a Transfer of €30 in Groceries. A pays €250 and B pays €120 for Groceries, and C pays €60 for Car.

| | A | B | C |
|---|---|---|---|
| Groceries quota after the Transfer | €230 | €100 | €70 |
| Car quota | €60 | €30 | €0 |
| Paid | €250 | €120 | €60 |
| Settlement (paid − quotas) | −€40 | −€10 | −€10 |
| Remaining Balance (income − quotas) | €1,710 | €870 | €930 |

**3. Incomes of 0.** One category of €100.

| Case | A | B | C |
|---|---|---|---|
| A and B earn €2,000 each, C earns 0 | €50 | €50 | €0 |
| Nobody has an income | €33.34 | €33.33 | €33.33 |
| Only B and C are responsible and earn 0; A earns €2,000 | €0 | €50 | €50 |

**4. Amounts Owed.** The first two and the last use incomes of A €5,000, B €3,000 and C €2,000 (50/30/20).

| Case | Result |
|---|---|
| A pays Rent €1,500, B pays Utilities €200, C pays Netflix €20, all on budget | B sends A €316, C sends A €324 |
| Under budget: Rent is €1,000 and A pays €800 | B sends A €240, C sends A €160 |
| Over budget, equal incomes: Rent is €900, A pays €1,000 and B €200 | B sends A €150, C sends A €300 |
| Transfer: Rent is €1,000, C gives A €200 of quota, A pays €1,000 | B sends A €300, C sends nothing |

**5. Savings Goals, seen in December 2026.** In the first, third and fourth, A earns €3,000 and B €2,000, and the goal is €1,500 with €500 saved.

| Case | Contributions a month | Projected Date |
|---|---|---|
| Target June 2027, so 5 months to save | A €120, B €80 | May 2027, On Track |
| €100 by April 2027, three equal incomes: €33.34 a month | A €11.14, B €11.10, C €11.10 | March 2027, On Track |
| Target June 2027, but A customises theirs to €20 | A €20, B €80 | October 2027, 4 months late |
| Target January 2027, so no full month left | A €600, B €400 | January 2027, On Track |

In the second case, equal earners differ by 4 cents, because Income Split follows the percentages on screen: 33.4%, 33.3% and 33.3%. The difference grows with the amount: €300 a month gives €100.20, €99.90 and €99.90.

**6. Savings ceiling.** A earns €3,000 and B €2,000, and one category costs €4,500, so €300 and €200 remain. A saves €300.01 across two goals and is over the ceiling. B saves exactly €200 and is not.

## Mutation testing

Fallow 3.59.1 made 290 small changes to `src/calculations`, `src/money/money.ts` and `src/calendar/months.ts` on 2026-12-24.

- **New tests:** five gaps, each closed with a test that fails when the change is made: the 20-Member limit counting Members who are even, the order of senders and receivers, saving less than the ceiling, a division that comes out even, and exactly €1M in short form. `months.ts` had only database tests, so it got pure ones.
- **Changes that hang the tests:** Fallow reports these as timeouts. 21 in `amounts-owed.ts` were rerun one at a time and still hung after 20 seconds, when the tests normally take a few. One in `months.ts` makes a loop endless. All count as caught.
- **Survivors with a reason:** 14 changes can't alter a result.

| Where | Change | Why no result changes |
|---|---|---|
| `split.ts:45`, `amounts-owed.ts:26` (two) | How equal IDs or equal keys compare | IDs are unique, and payments with the same sender are already in order |
| `amounts-owed.ts:45`, `74`, `94`, `98`, `125` | `>` or `<` becomes `!=` | The value can't pass 0 or the end: quotas and payments are never negative, and the loops step exactly onto their last value |
| `amounts-owed.ts:67` (two), `70` (two) | More Members count as senders or receivers | The payment then comes out as 0 or less, and line 74 drops it |
| `amounts-owed.ts:96` | Sums get the opposite sign | Only whether a sum is 0 matters |
| `amounts-owed.ts:150` | The exact search also runs above 20 Members | The limit protects time and memory, which double with each Member. It doesn't change what is correct |
