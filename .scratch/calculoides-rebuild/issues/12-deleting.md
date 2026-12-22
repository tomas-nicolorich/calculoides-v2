# Deleting groups, categories and "Delete all"

Type: grilling
Label: wayfinder:grilling
Status: resolved
Blocked by: 06, 10

## Question

What does each delete remove, who may run it, and what happens to archived records?

Cover deleting a Group, deleting a Budget Category that has expenses or archived records, deleting one expense or Transfer, and "Delete all" for expenses and Transfers. The brief proposes that "Delete all" becomes Owner only and leaves archived records alone.

## Answer

Deletes are permanent and never touch an archived Period, except when the Owner deletes the whole Group. Decided with Tomas on 2026-12-22. The terms are in [the glossary](../../../GLOSSARY.md).

| Delete | Who | What it removes |
|---|---|---|
| One Expense | The Member who paid it, or the Owner | That Expense |
| One Transfer | Either Member in it, or the Owner | That Transfer |
| "Delete all" Expenses, or Transfers | Owner | Every Expense, or every Transfer, in the Open Period on screen |
| Budget Category | Owner | The category from the next month on (see point 3) |
| Savings Goal | Owner | The goal, its Current Amount and its Contributions |
| Group | Owner | Everything in the Group, archived Periods included |

1. **Every delete** asks for confirmation. There is no trash and no undo.
2. **Archived Periods** refuse deletes. The Owner has to undo the Archive first.
3. **Budget Categories** stop instead of taking their records with them:
   - Archived Periods don't change.
   - Past Open Periods keep the category, its Budget Quotas and its records.
   - The Current Period keeps it until the month ends if it has any Expenses or Transfers there. It is then an Ending Category. With no records there, it leaves the Current Period at once.
   - From the next month on, it is gone.
4. **Ending Categories** still accept Expenses and Transfers dated in the Current Period or a past Open Period. The Owner can press "Keep category" until the month ends. After that, or if the category went at once, the Owner creates a new one, which may reuse the name.
5. **"Delete all"** keeps separate buttons for Expenses and Transfers. The confirmation names the month and how many records will go.
6. **Groups:** the Owner can delete one while other Members remain, and must type its name to confirm. The dialog suggests printing Monthly Reports first. Invitations go too; User accounts stay. A mistake can only be recovered within Neon's 6-hour restore window.
7. **Savings Goals** are not part of an Archive, so deleting one changes no history.

"Delete all" is narrower than the brief's proposal, which covered every unarchived month at once.

**What the old code does:** any Member can delete any Expense, Transfer or Savings Goal. `deleteAllExpenses` and `deleteAllTransfers` delete every record in the Group, archived ones included. Deleting a category is Owner only, and the database deletes its Expenses and Transfers with it (`onDelete: Cascade`). Nothing deletes a Group.
