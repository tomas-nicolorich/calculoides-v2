# Data model

Type: grilling
Label: wayfinder:grilling
Status: resolved
Blocked by: 01, 04, 05, 06, 07, 08, 10, 11, 12, 13, 19, 20, 21, 23

## Question

Which tables, keys, constraints and indexes does the new database have?

Turn the settled rules into one schema: amounts in integer cents, existing user UUIDs, Better Auth's tables, what each foreign key does on delete, and an index for each foreign key the app queries. Decide which rules the database enforces and which the app enforces.

## Answer

Each Period has its own copy of its Members, incomes and Budget Categories, and records point at that copy. Decided with Tomas on 2026-12-23. The full schema, with every key, constraint and index, is [schema.sql](../assets/schema.sql).

**Tables**

| Area | Tables |
|---|---|
| Better Auth | `users`, `sessions`, `accounts`, `verifications` |
| Groups | `groups`, `members`, `invitations` |
| Periods | `periods`, `period_members`, `period_categories`, `period_category_members`, `categories` |
| Records | `expenses`, `transfers` |
| Archive results | `settlements`, `archived_quotas`, `archived_amounts_owed` |
| Savings | `savings_goals`, `custom_contributions` |

**Months**

1. **What a Period copies:** each Member's income, and each category's name, icon, amount, selection and "Show who owes whom" setting. `categories` holds only an ID, so a category can be followed across months.
2. **Creating a month:** the first request in a new month copies the month before, without Former Members and Ending Categories. It also fills in any months nobody opened. This runs before any other change to the Group.
3. **A record's month** is a column the database works out from its date.
4. **Archive:** the Period gets an archive date, and the results are saved: Settlements with each Member's Income Percentage, Budget Quotas before Transfers, and Amounts Owed. A later fix to the calculation can't change an archived month. Undo clears the date and deletes the results. [Old feature specs](25-old-feature-specs.md) found that the percentage was missing, and it was added on 2026-12-23.

**Who enforces what**

| Database | App |
|---|---|
| A payer, giver or receiver counts in that month, and the category exists in it | Archived Periods refuse changes |
| At most one Owner per Group, who can't be a Former Member | Every Group has an Owner |
| Everything in a record belongs to the same Group | No future dates |
| Expenses and Transfers are above zero; incomes and category amounts aren't negative | A Transfer stays within the giver's quota |
| One unanswered or declined Invitation per email and Group | Permissions |

5. **Writing to a Period:** every write goes through one shared function that locks the Period and checks that it is open, so an Archive and a new Expense can't collide.

**Deleting**

6. **Records block deletes:** a category or Member can't disappear from a month that has records pointing at them.
7. **Deleting a Group** takes one transaction, in this order: Expenses, Transfers, Periods, Group. A single delete of the Group fails, because the database cascades in the wrong order.
8. **Users** can't be deleted while they have a Member record.

**Details**

9. **Amounts** are whole cents in `integer` columns, up to about €21 million each.
10. **IDs** are UUIDs, and everything the [import](18-migration-switch.md) copies keeps its own.
11. **Emails** are stored in lowercase.
12. **Invitations:** the database stores only a hash of the link's token. "Expired" is worked out from the date. Cancelled and removed ones are deleted, and inviting a declined email again replaces the declined one. Accepted ones stay, so the link can lead the Member to the Group.
13. **Contributions:** only customised amounts are stored. The rest follow incomes and are recalculated when someone leaves or an income changes. This clarifies point 4 of [What happens when a member leaves](06-member-leaves.md).
14. **Rejoining in the same month** with a different income counts as a normal income change. This clarifies point 7 of the same ticket.

**Rejected:** storing only changes ("€2,000 from March"), because every query would have to work out each month's figures; database triggers for archived months, because they get in the way of deleting a Group and are harder to test.

**Tested** on Postgres 19 in a container, with made-up data: the schema loads, a month copies without a Former Member or an Ending Category, the database refuses eight kinds of invalid change, and deleting a Group leaves nothing behind. Rerun with `/home/tomas/Work/tries/2026-12-23-calculoides-data-model/run.sh`.

**Not tested:** the same schema written in Drizzle, Better Auth with these plural table names, filling in several skipped months, and two writes at the same time.
