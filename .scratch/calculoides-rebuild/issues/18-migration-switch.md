# Migration, switch and rollback

Type: grilling
Label: wayfinder:grilling
Status: resolved
Blocked by: 02, 03, 17, 22

## Question

How do the data and users move, and how do we go back if something is wrong?

Starting point: freeze the old app, copy the data, compare each group's totals, open the new app. Downtime is fine. Decide how the old app is frozen, which totals must match given that the period rule may change them, how Tomas reviews the category restrictions, how the domain moves, how long the old app and its database stay available, and what happens to data entered in the new app if we roll back.

The deployed old app deletes a category's Transfers whenever someone saves that category, and leaves Transfers out of Remaining Balance and the savings ceiling (see the [Feature inventory](04-feature-inventory.md)). So Transfers may be missing, and the old totals may be wrong. Decide what the comparison uses as the correct figure. On 2026-12-22 Tomas chose to leave the deployed app as it is, so this can continue until the switch.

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

## Answer

The new app starts fresh: people, Groups, Budget Categories and Savings Goals move, and no Expense or Transfer does. The month of the switch is the first Period. Decided with Tomas on 2026-12-23. This replaces the parts of the question about past months, future dates, Madrid days and old Settlements.

**In the live database** (counted by Tomas on 2026-12-23): 2 Groups with 5 and 4 Members, 9 Users and 10 logins, 16 categories of which 5 are restricted, 6 Expenses from September 2026, 3 Transfers from July 2026, and no Settlements, archived Expenses or Invitations.

**What moves**

1. **Copied, with their IDs:** Users and password hashes, Groups and their Owners, Members with their join dates and incomes, Budget Categories, and Savings Goals with their Current Amounts and customised Contributions. The import creates one Period per Group, for the month of the switch. "Show who owes whom" starts off everywhere.
2. **Left behind:** all Expenses and Transfers, even from the month of the switch. Members re-enter by hand any that they want from that month.
3. **Demo Group:** the import skips it, along with Users who belong to no other Group. Tomas confirms at the switch that it is the right one.
4. **Restricted categories:** the import lists each one with its Members and a suggestion: "everyone" if all current Members are linked, otherwise "only these". Tomas confirms or changes each one in the rehearsal, and the switch reuses the answers. The import stops if a restricted category has no answer.
5. **Accounts:**
   - A login without a User is skipped; that person can sign up again.
   - A User without a name gets the part of their email before the @.
   - An unconfirmed email stays unconfirmed, and that User gets a confirmation link when they log in.
6. **The import stops** if two emails differ only in capitals, an amount breaks the new limits, or a Group's Owner isn't one of its Members.

**How the import runs**

7. **Import:** one script on Tomas's machine reads Supabase and writes to Neon directly, without saving a file. It writes to an empty database in one transaction, so a failure leaves nothing behind. The rehearsal and the switch use the same script.
8. **Comparison:** a second script checks the new database against the old one, never against the old screens. Members, incomes, category amounts, and each Savings Goal's target, Current Amount and Contributions must match to the cent. Each Member's Budget Quotas must match the old `develop` calculation, run without Transfers and with the answers from point 4. A category where no responsible Member has an income is the one intended difference: its old quotas are €0, and its new ones are equal. Any other difference stops the switch.

**Rehearsal**

9. It runs once every screen is finished, just before the switch, on the setup from [Local, preview and production environments](22-environments.md). It passes when:
   - the comparison matches;
   - Tomas logs in with his current password, and every other hash has the expected format;
   - Tomas has checked the main screens and one email;
   - pausing and resuming the old app has been tried once.
10. Tomas deletes the Neon branch, its Vercel project and its Resend key as soon as it passes, because the branch holds real data.

**Switch**, in the first days of a month, so there is little to re-enter:

1. Tell all Members beforehand: when it happens, that they log in again with the same password, and that old Expenses and Transfers don't move.
2. Pause the old Vercel project. Visitors get an error page, including on the password screens.
3. Run the import into production.
4. Run the comparison. If anything differs, resume the old app and stop.
5. Move `calculoides.com` to the new Vercel project.
6. Log in, add and delete an Expense, and send a password reset email to Tomas.
7. Tell the Members it's ready.

**Going back**

11. For 30 days, Tomas can pause the new app, move the domain back and resume the old one. Records entered in the new app are re-entered by hand from a list its database gives. Passwords changed there revert.
12. If the old Supabase project has paused itself, Tomas has to restore it first.
13. After 30 days, Tomas deletes the old Vercel and Supabase projects. The 9 old records are then lost for good.

**Rejected:** giving past months today's incomes and amounts, because Tomas prefers a fresh start; copying new data back automatically, because it needs a second script that would probably never run.

**Checked in the docs, not tried:** Vercel can pause and resume a project, and visitors then see a 503 error. Supabase allows a year to restore a paused free project.

**Not checked:** whether the old and new Vercel projects will be in the same account, which affects how the domain moves; and which 5 categories are restricted.
