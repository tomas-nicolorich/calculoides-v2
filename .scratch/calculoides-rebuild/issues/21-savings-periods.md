# Savings under the period rule

Type: grilling
Label: wayfinder:grilling
Status: resolved

## Question

Which Period sets the savings ceiling, and how do the Projected Date and the target month count months?

The ceiling is a Member's income minus what they have budgeted. The old app calculates it from everything dated from the 1st of this month onwards, future months included, which contradicts [What a period is](05-what-a-period-is.md). Months remaining leave out both the current month and the target month (`shared/logic/projection.ts`), while the Projected Date adds months to today. Decide whether both counts stay, and fix the time zone bug in the target month by using plain calendar days and Madrid's current month.

## Answer

The Current Period sets the savings ceiling, and both month counts start next month. Decided with Tomas on 2026-12-23. The terms are in [the glossary](../../../GLOSSARY.md).

**The ceiling**

1. **Which Period:** the ceiling is a Member's income minus their total Budget Quotas in the Current Period, Transfers included, whichever month is selected elsewhere. It matches the dashboard's figure for the Current Period. A Transfer therefore moves the ceiling for that month only.
2. **Several goals:** the ceiling covers a Member's Contributions to all Savings Goals added together.
3. **Going over it** shows a warning and never blocks saving.

**Counting months**

4. **Months remaining:** the count leaves out the Current Period and the target month. The Current Amount is assumed to include this month's saving already, and the money is ready when the target month starts. In December, a goal that needs €1,000 more by June asks for €200 a month from January to May. The monthly total rounds up to the next cent ([Tests and CI](27-tests-ci.md)).
5. **Target Date and Projected Date** are calendar months, without a day. The Projected Date is the month of the last Contribution needed, counting from next month: May in the example above.
6. **On Track or delayed:** a goal is On Track if its Projected Date is the target month or earlier. After that, it shows how many months late it is. Income Split aims to finish one month early, so one slightly low month doesn't make a goal late.
7. **Time zone:** "this month" is the Current Period, so it follows Madrid. Storing the target as a plain month removes the old time zone bug.

**Target month close or past**

8. **No full months left:** if the target is next month, this month or a past month, Income Split asks for the whole remaining amount in one Contribution.
9. **Earliest target:** next month is the earliest month anyone can pick.
10. **Unfinished goals:** when the target month arrives, the goal stays open, shows as delayed and keeps asking for the whole remainder until someone picks a later month. Its other fields can be edited without changing the month.

**Rejected:** counting the target month as a month to save in. It lowers the Contributions (€166.67 in the example), but the money is only ready during the target month, not at its start.

**What the old code does:** `savings.ts` counts Transfers dated from the 1st of this month onwards in the ceiling, future months included. `useContributionSession.ts` compares each goal with the ceiling separately, so two goals can each fit while their total doesn't. `SavingsGoalForm.tsx` asks for a month but stores midnight UTC on its 1st, which shows as the previous month in time zones west of UTC. It also accepts past months.
