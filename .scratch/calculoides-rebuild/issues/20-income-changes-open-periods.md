# Income changes and open periods

Type: grilling
Label: wayfinder:grilling
Status: resolved

## Question

When a Member changes their income, or someone joins, which open Periods get new quotas?

[What a period is](05-what-a-period-is.md) allows several past months to stay open. The old app keeps one income per Member and calculates quotas when it shows them, so a raise in December would also change the quotas of an open October. Decide whether each Period keeps its own incomes and Members, from which month a change applies, and whether the same rule covers a change to a Budget Category's monthly amount. [What happens when a member leaves](06-member-leaves.md) covers leaving. [Category restrictions and transfers](11-category-restrictions-transfers.md) covers changing who is responsible for a category: that applies from the Current Period, and past Open Periods keep the old selection.

Also decide which incomes, Members and category amounts a Period uses when the Owner undoes its Archive, which [has no time limit](10-archive-rules.md).

## Answer

Each Period keeps its own incomes, Members, categories and category amounts, and a change applies from the Current Period. Decided with Tomas on 2026-12-23. The terms are in [the glossary](../../../GLOSSARY.md).

**From which month a change applies**

1. **Income:** a new income applies to the whole Current Period, whichever day it is entered, and to later ones. Past Open Periods keep the old income.
2. **Joining:** a new Member counts from the month they join, with full Budget Quotas, so the other Members' quotas go down that month. Past Open Periods stay without them.
3. **Budget Categories:** a new category or a new amount applies from the Current Period. Past Open Periods keep the old amount and don't show the new category. A new name shows in every Open Period.
4. **No scheduled changes:** a raise that starts in January is entered in January.

**Corrections and undo**

5. **Correcting a past Open Period:** only the Owner can do it. With that month selected, they can correct a Member's income or a category's amount, for that month alone. This includes a Former Member's income in a month that still counts them. An archived Period has to be undone first. On a past Open Period, the dashboard hides New Category, Edit and Delete for everyone and gives the Owner a "Correct amount" action ([Old feature specs](25-old-feature-specs.md)).
6. **Undoing an Archive:** the Period gets back its own incomes, Members, categories and amounts, whatever has changed since. Archiving it again without changes gives the same Settlements.

**Who, and what happens to Transfers**

7. **Who can change an income:** each Member changes their own, and the Owner can change anyone's.
8. **Transfers** stay as recorded when an income or an amount changes, even if that makes a quota negative. [Category restrictions and transfers](11-category-restrictions-transfers.md) already sets this rule for a change of selection.

**Rejected:** counting a new Member only from the month after they join. They would have a quota of €0 on anything they pay in their first month.

**What the old code does:** `prisma/schema.prisma` stores one income per Member, and `budget.ts` calculates quotas from it when it shows them, so every change rewrites all unarchived months. `updateMemberIncome` in `group.ts` lets any Member change anyone's income.
