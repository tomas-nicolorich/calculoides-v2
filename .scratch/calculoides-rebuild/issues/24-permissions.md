# Permissions as a whole

Type: grilling
Label: wayfinder:grilling
Status: resolved
Blocked by: 06, 07, 10, 11, 12, 17, 20, 21, 23

## Question

What may an Owner, a Member and a Former Member each do, in one list?

Collect the permissions already settled in the tickets above, and decide the ones that none of them covers. Known gaps:

- Adding or editing an Expense in another current Member's name.
- Editing an existing Transfer, if that is possible at all.
- Creating and editing Budget Categories and Savings Goals.
- Changing another Member's Contribution. The old code lets any Member do it, against the old glossary.

## Answer

Members manage their own records, incomes and Contributions, and plan the Group's categories and Savings Goals. The Owner can also act for anyone, delete shared things and run the Group. Decided with Tomas on 2026-12-23. Links lead to the ticket that settled an action; actions without a link were decided here. The terms are in [the glossary](../../../GLOSSARY.md).

| Action | Member | Owner |
|---|---|---|
| **Expenses** | | |
| Add or edit | Only ones they paid | Any |
| Change who paid | No | Yes |
| [Delete](12-deleting.md) | Only ones they paid | Any |
| **Transfers** | | |
| [Record](11-category-restrictions-transfers.md) or [delete](12-deleting.md) | Only ones they give or receive | Any |
| Edit | No | No |
| **Both** | | |
| ["Delete all"](12-deleting.md) in one Open Period | No | Yes |
| **Budget Categories** | | |
| Create or edit, from the Current Period on | Yes | Yes |
| [Delete, or "Keep category"](12-deleting.md) | No | Yes |
| [Correct an amount in a past Open Period](20-income-changes-open-periods.md) | No | Yes |
| **Incomes** | | |
| [Change, from the Current Period on](20-income-changes-open-periods.md) | Their own | Anyone's |
| [Correct in a past Open Period](20-income-changes-open-periods.md) | No | Yes |
| **Savings** | | |
| Create or edit a Savings Goal | Yes | Yes |
| [Delete a Savings Goal](12-deleting.md) | No | Yes |
| Customise or reset a Contribution | Their own | Anyone's |
| **Months** | | |
| [See every Period and print](10-archive-rules.md) | Yes | Yes |
| [Archive and undo](10-archive-rules.md) | No | Yes |
| **Group** | | |
| [Leave](06-member-leaves.md) | Yes | Yes, after choosing the next Owner |
| [Remove another Member](14-invitation-members-screens.md) | No | Yes |
| [See and manage Invitations](07-invitation-rules.md) | No | Yes |
| [Rename the Group or change its Owner](14-invitation-members-screens.md) | No | Yes |
| [Delete the Group](12-deleting.md) | No | Yes |

1. **Former Members** see nothing and can do nothing in the Group. Only the Owner can add, edit or delete records in their name, in Open Periods that still count them ([What happens when a member leaves](06-member-leaves.md)). One exception, decided in [55](55-review-step-4.md): a current Member can delete a Transfer they had with a Former Member.
2. **Past Open Periods:** the rules for Expenses and Transfers are the same there. Archived Periods refuse changes from everyone, the Owner included.
3. **Fixing a Transfer:** delete it and record it again.
4. **Editing a Budget Category** covers its name, icon, amount, selected Members and "Show who owes whom". Any Member can therefore change everyone's quotas.
5. **Editing a Savings Goal** covers all its fields, including the Current Amount and Target Date.
6. **Changing Owner** takes effect as soon as the current Owner confirms, and the new one doesn't have to accept. The old Owner becomes an ordinary Member, and only the new Owner can hand the role back.
7. **On screen,** the app hides actions the person can't do. The server checks every action too.

**Rejected:** letting any Member add Expenses for others, because Transfers and deletes already limit Members to their own records; letting only the Owner edit Budget Categories, because every budget change would wait for them.

**What the old code does:** any Member can add or edit an Expense with any payer, create and edit categories and Savings Goals, and change anyone's Contribution. Transfers can't be edited.
