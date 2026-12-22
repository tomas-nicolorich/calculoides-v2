# What a period is

Type: grilling
Label: wayfinder:grilling
Status: resolved

## Question

What does "the current period" mean, everywhere in the app?

The glossary says an Archive covers "a selected month". The brief proposes "everything not archived". The old app uses both the calendar month and "not archived". Budgets are monthly, so decide what quotas and balances show when a group skips archiving for several months, and where an expense dated in an earlier or later month counts.

## Answer

A Period is one calendar month. Decided with Tomas on 2026-12-22. The terms are in [the glossary](../../../GLOSSARY.md).

1. **Budget:** every Period has its own full monthly budget. Skipped archives leave several Periods open, and their figures never add up into the current one.
2. **Which Period a record counts in:** Expenses and Transfers count only in the month of their date. The date can be today in Madrid or earlier, never later.
3. **Dates:** a date is a plain calendar day, without a time. The current Period and the default "today" use Europe/Madrid for everyone: the app converts the device's time to Madrid time. A date picked by hand is stored exactly as picked.
4. **Archiving:** the Owner archives one Period at a time, only after it has ended in Madrid, in any order. A Period with no Expenses or Transfers doesn't need archiving and is never listed as waiting.
5. **Archived Periods refuse changes:** nobody can add a record to one, move a record into one by changing its date, or edit a record in one. The app says which month is archived. [Deleting](12-deleting.md) covers deletes.
6. **Screens:** the dashboard, category cards, Transfers and expenses list open on the current Period and share one month selector, which stops at the current month. A notice names past Periods that still need archiving and links to them.
7. **Default date while viewing another month:** the last day of a past month. The user can change it, on Transfers too.
8. **Expenses list:** it shows the selected month, and "Total" sums the whole month. The from/to filters search across months, and then "Total" sums every match.

Points 2, 6 and 7 first allowed future dates. Tomas ruled them out later on 2026-12-22, while answering [What happens when a member leaves](06-member-leaves.md).

This replaces the brief's proposal of "not archived everywhere". That rule would compare several months of spending with one month's budget whenever a group skips an archive.

**What the old code does:** the summary and the savings ceiling count everything dated from the 1st of this month onwards, future months included, using the server's clock (`summary.ts`, `savings.ts`). Category cards count every unarchived record against one month's budget (`budget.ts`). `archive.ts` already archives by calendar month, but no screen calls it.
