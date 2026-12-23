# Migration, switch and rollback

Type: grilling
Label: wayfinder:grilling
Status: open
Blocked by: 02, 03, 17, 22

## Question

How do the data and users move, and how do we go back if something is wrong?

Starting point: freeze the old app, copy the data, compare each group's totals, open the new app. Downtime is fine. Decide how the old app is frozen, which totals must match given that the period rule may change them, how Tomas reviews the category restrictions, how the domain moves, how long the old app and its database stay available, and what happens to data entered in the new app if we roll back.

The deployed old app deletes a category's Transfers whenever someone saves that category, and never counts Transfers in balances (see the [Feature inventory](04-feature-inventory.md)). So Transfers may be missing, and the old totals may be wrong. Decide what the comparison uses as the correct figure. On 2026-12-22 Tomas chose to leave the deployed app as it is, so this can continue until the switch.

Under [What a period is](05-what-a-period-is.md), every past month with unarchived records arrives as an open Period. Decide whether to archive them before or after the switch, or leave them open. The old dates are timestamps, so the migration must turn each into a calendar day in Madrid time.

Under [Income changes and open periods](20-income-changes-open-periods.md), each Period keeps its own incomes, Members and category amounts, but the old app stores only today's. Decide which figures the past months get when they arrive.

The new app refuses future dates. Before the move, list every Expense and Transfer dated after the switch day so Tomas can correct or delete each one. The import refuses to run while any remain (Tomas, 2026-12-22).

Backups are decided: none for now, and no dumps to Tomas's machine (Tomas, 2026-12-22). Neon's own 6-hour restore is the only safety net, so the rollback plan can't rely on a dump.

Under [Local, preview and production environments](22-environments.md), one rehearsal runs the new app on Vercel against a Neon branch with a copy of the real data, and emails only Tomas. Decide when it runs, how the copy gets there, what it must prove, and when it is deleted.

The schema in [Data model](17-data-model.md) is stricter than the old one, so the import has to:

- Create a Period, with its Members, incomes and categories, for every month from the Group's first record to the switch. The database refuses records without it.
- Point Transfers at Members, because the old ones point at `category_members`.
- Give a name to any User without one: the old column allows that, and the new one doesn't.
- Check for emails that differ only in case, and for amounts that are zero, negative or above the limit.

Decide what the old Settlements become. The old app saved neither quotas per category nor Amounts Owed.
