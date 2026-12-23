# Archive, undo and history rules

Type: grilling
Label: wayfinder:grilling
Status: resolved
Blocked by: 05

## Question

What does an Archive record, how long can the Owner undo it, and what does the history show?

Today undo works for 10 seconds. Decide whether that limit stays, what undo does if someone added expenses since, what the history keeps for each period (expenses, transfers, quotas, settlements), who can see it, and whether an archived record can ever change.

## Answer

An Archive is a snapshot of one month that every Member can read and print, and the Owner can undo it at any time. Decided with Tomas on 2026-12-22. The terms are in [the glossary](../../../GLOSSARY.md).

1. **Undo:** the Owner can undo any Archive, in any order, with no time limit. Undo deletes the Period's Settlements and saved figures and makes it an Open Period again, with the same Expenses and Transfers. Archiving it again calculates everything afresh. The app keeps no log of undone Archives.
2. **Expenses added since the Archive:** this can't happen, because [archived Periods refuse changes](05-what-a-period-is.md).
3. **What an Archive keeps:** everything needed to show the month as it was. Later changes to incomes or categories never alter it. Members appear under their current name.
   - Each Member's income, Income Percentage and Settlement, with total paid and total quota.
   - Each Budget Category's name, amount and Budget Quotas.
   - All Expenses and Transfers.
   - The Amounts Owed, which the Monthly Report also prints. [Who pays whom](23-who-pays-whom.md) added this on 2026-12-23.
   - Savings Goals are not part of it.
4. **Who sees it:** every current Member sees the whole history, including months before they joined. Only the Owner archives and undoes. Former Members see nothing.
5. **What a Settlement means:** total paid minus total quota, shown as an amount over or under quota. It doesn't say who pays whom: when a Group spends less than its budget, every Member can be under quota.
6. **Settling up:** the app doesn't track whether Members paid each other after an Archive.
7. **Printing (new feature):** every current Member can print two documents. A Print button opens the browser's print window with a clean page layout, and the user saves the PDF and sends it themselves. This adds no dependency.

| | Monthly Plan | Monthly Report |
|---|---|---|
| Purpose | The month before any spending | The finished month |
| Available for | The Current Period and any past one | Archived Periods only |
| Figures | Latest ones for an Open Period, saved ones for an archived Period | Saved ones |
| Per Member | Income, Income Percentage, total quota, what is left after it | The same, plus the Settlement: paid, quota, amount over or under |
| Per Budget Category | Amount and each Member's Budget Quota | The same, plus the amount spent |
| Expenses and Transfers | Left out | Full list |

Undoing an Archive can leave PDFs that someone already sent out of date.

**Rejected:** Settlements based on real spending, which would show who pays whom. They need a new calculation and wouldn't match the quota figures shown during the month.

**What the old code does:** `archive.ts` allows undo for 10 seconds. It saves only total paid, total quota and the difference per Member, so a later change to a category's amount or an income hides how an old quota came about. Nothing in the app prints.
