# What happens when a member leaves

Type: grilling
Label: wayfinder:grilling
Status: resolved

## Question

When a Member leaves or is removed, what happens to their expenses, transfers, settlements, savings contributions and unsettled balance?

Today their expenses and settlements are deleted with them. Also decide what happens when the Owner leaves, when the last Member leaves, when a former Member rejoins, and when a User deletes their account, if that is possible at all.

## Answer

The Group keeps everything a Member recorded, and they stop counting from the next month. Decided with Tomas on 2026-12-22. The terms are in [the glossary](../../../GLOSSARY.md).

1. **Records:** Expenses, Transfers and Settlements stay in the Group under the person's name, marked as a Former Member.
2. **When it takes effect:** they keep their full Budget Quotas in the month they leave and in earlier open Periods. The other Members' quotas change from the next month.
3. **Unsettled balance:** it never blocks leaving. The confirmation shows their balance for each open Period, and the Archive fixes each Settlement as usual.
4. **Savings:** their Contributions stop immediately, and each Savings Goal keeps its Current Amount. Goals on Income Split divide the monthly total among the remaining Members. On other goals, customised Contributions stay as they are, so the Projected Date can move later; the rest are recalculated ([Data model](17-data-model.md) clarified this on 2026-12-23).
5. **Owner leaves:** they choose the next Owner while leaving, with the longest-Tenure Member preselected. The handover and the departure succeed or fail together.
6. **Last Member:** they can't leave. The app offers to delete the Group instead; [Deleting](12-deleting.md) decides what that removes.
7. **Rejoining:** a Former Member who accepts a new Invitation continues their old Member record and history. They count from the month they rejoin, and the months away stay without them. Tenure restarts, they enter their income again, and customised Contributions don't come back. Leaving and rejoining in the same month doesn't change that month's quotas, unless they enter a different income ([Data model](17-data-model.md) clarified this on 2026-12-23).
8. **Access:** a Former Member loses all access to the Group immediately.
9. **Correcting their records:** in open Periods that still count the Former Member, only the Owner can add, edit or delete Expenses and Transfers in their name. In later Periods they are not an option for new records.
10. **Deleting an account:** left out of the rebuild. It doesn't exist today, and only Tomas's household uses the app.

While answering this, Tomas also ruled out future dates for Expenses and Transfers, so nobody can leave records behind in a month that doesn't count them. [What a period is](05-what-a-period-is.md) holds that rule.

**What the old code does:** `prisma/schema.prisma` deletes a Member's Expenses, Settlements, Transfers and Contributions along with the Member. `GroupService.removeMember` picks the next Owner by Tenure without asking, and runs that handover outside its transaction. If the last Member leaves, the Group stays without Members, and `hasAccess` still lets its former Owner in.
