# Who pays whom

Type: grilling
Label: wayfinder:grilling
Status: resolved
Blocked by: 10, 11

## Question

How does a new dashboard section work out and show who has to pay whom?

Tomas asked for this on 2026-12-23. In his example, one Member pays the whole rent and everyone else sends that Member their part. Decide:

- **Which categories count:** Tomas suggested choosing them by hand, choosing which to skip, or counting only categories where one Member paid everything.
- **The calculation:** what each Member owes when a category is under or over budget, or when several Members paid.
- **Paying:** whether recording a [Transfer](11-category-restrictions-transfers.md) settles the debt, and whether the section can create that Transfer.
- **Months:** whether past Open Periods show their debts, and whether an Archive, the Monthly Plan or the Monthly Report includes them.

[Archive, undo and history rules](10-archive-rules.md) decided that a Settlement doesn't say who pays whom, and rejected Settlements based on real spending. Decide whether this section sits beside that rule or changes it.

## Answer

A dashboard section shows, for reference only, what each Member should send to whom so that the spending in the marked categories follows the quotas. Decided with Tomas on 2026-12-23. The terms are in [the glossary](../../../GLOSSARY.md).

**Which categories count**

1. Each Budget Category has a setting, "Show who owes whom", off by default. It is meant for bills like Rent that one Member pays in full, and stays off for categories like Groceries where everyone pays as they go.
2. Whoever can edit the category can change the setting. The change applies from the Current Period, and past Open Periods keep the setting they had.

**The calculation**

3. **Each Member's part:** in each marked category, their Budget Quota after any Transfers. If the Group spent less than the category's amount, every part shrinks in proportion: part = quota × spent ÷ amount.
4. **Overspending:** nobody owes more than their quotas. Anything spent above the amount stays with whoever paid it until the category's amount is raised. If several Members paid, they share the extra in proportion to what each paid.
5. **Total:** each Member's payments, without any such extra, minus their parts, added up across all marked categories. Members below zero send money to Members above zero, in as few payments as possible, so a Member may pay someone who didn't pay that exact bill.
6. **Former Members** are included for the month they leave. Categories with "No Members selected" are skipped, because nobody has a quota there.

Example with a 50/30/20 split and Groceries not marked. A pays Rent (€1,500), B pays Utilities (€200) and C pays Netflix (€20):

| | A | B | C |
|---|---|---|---|
| Parts | 750 + 100 + 10 = €860 | 450 + 60 + 6 = €516 | 300 + 40 + 4 = €344 |
| Paid | €1,500 | €200 | €20 |
| Difference | +€640 | −€316 | −€324 |

B sends A €316, and C sends A €324.

**Paying**

7. The app doesn't track these payments: no "Mark as paid", no reminders and no button to create a Transfer. Transfers are for other occasions. A Transfer in a marked category still changes the result, because it changes quotas.

**Where it shows**

8. The dashboard shows the section for the Current Period only, and hides it when a past month is selected ([Old feature specs](25-old-feature-specs.md)). Each past Period's page in History shows its own figures. Nothing carries over to the next month.
9. An Archive keeps the figures, and the Monthly Report prints them. The Monthly Plan leaves them out.
10. Every Member sees all the payments, with their own first. The section is hidden when no category is marked, and says "Nobody owes anything" when everything is even. It carries the note "Based on the categories marked for this. The app doesn't track these payments."

**Settlements** don't change, and the rule in [Archive, undo and history rules](10-archive-rules.md) still holds. A Settlement covers every category and compares payments with full quotas, so its figures can differ from this section's.

**Rejected:** detecting categories where one Member paid everything, because a category would drop out once a second Member paid for something in it; one debt per category, because Tomas wants the total; settling debts through Transfers.
