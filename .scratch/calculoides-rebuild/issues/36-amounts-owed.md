# Amounts Owed calculation

Type: build
Status: ready-for-agent
Blocked by: 35

Build step 2, tests only. Spec: "Calculations" in [the spec](../spec.md). Details: [Who pays whom](23-who-pays-whom.md).

## What to build

A pure function that takes a Period's marked categories and says who should send how much to whom.

## Acceptance criteria

- [ ] The worked example in the spec gives B → A €316 and C → A €324.
- [ ] When a category is under budget, every part shrinks in proportion to what was spent.
- [ ] When it is over budget, the extra stays with whoever paid, shared in proportion to what each paid. Nobody owes more than their quotas.
- [ ] Transfers change the parts, and a negative quota is handled.
- [ ] Former Members count in the month they left.
- [ ] Categories that aren't marked, have no Members selected, or where nobody has a quota are skipped. A category with an amount of €0 doesn't cause an error.
- [ ] What is sent equals what is received to the cent, whatever the rounding.
- [ ] The number of payments is as small as possible, and the same input always gives the same payments.
