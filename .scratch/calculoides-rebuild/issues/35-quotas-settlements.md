# Quotas and Settlements

Type: build
Status: ready-for-agent
Blocked by: 33

Build step 2, tests only. Spec: "Calculations" in [the spec](../spec.md). Details: [Category restrictions and transfers](11-category-restrictions-transfers.md).

## What to build

Pure functions in whole cents that work out each Member's Income Percentage, Budget Quotas, Remaining Balance and Settlement for one Period.

## Acceptance criteria

- [ ] Income Percentages have one decimal and add up to exactly 100.0.
- [ ] A category's Budget Quotas add up to exactly its amount. Leftover cents go to whoever lost most to rounding, then the higher income, then the lower ID. The order of the input never changes the result.
- [ ] A category for a Member Subset splits only among those Members.
- [ ] A Member with an income of 0 has a quota of €0. If all responsible Members have an income of 0, or none is selected, nobody has a quota.
- [ ] Transfers lower the giver's quota and raise the receiver's, including a receiver outside the category. A quota can become negative after a change of selection.
- [ ] A payer outside the category has a quota of €0, and their Expense counts in the category's total.
- [ ] A Settlement is total paid minus total quota after Transfers. Remaining Balance is income minus total quota after Transfers.
- [ ] The old repo's tests for quotas, rounding and Transfers are carried over, rewritten in cents.
