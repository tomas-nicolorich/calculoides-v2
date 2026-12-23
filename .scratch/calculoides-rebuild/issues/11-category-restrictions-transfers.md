# Category restrictions and transfers

Type: grilling
Label: wayfinder:grilling
Status: resolved
Blocked by: 05, 06, 19

## Question

How does a Budget Category record that it is limited to a Member Subset, and what may a Transfer do?

In the old app a category's first Transfer restricts the category by accident. Choose between an explicit restricted flag and pointing Transfers at group members. Decide who may take part in a Transfer in a restricted category, whether a Transfer can exceed a quota, and what happens to Transfers when the Member Subset changes.

[What happens when a member leaves](06-member-leaves.md) keeps a Former Member's Transfers and their quotas for the month they leave. Decide who becomes responsible for a restricted category from the next month when everyone in its Member Subset has left.

## Answer

A Budget Category remembers whether it applies to everyone or to a Member Subset, and Transfers never affect that. Decided with Tomas on 2026-12-23. The terms are in [the glossary](../../../GLOSSARY.md).

**Who is responsible for a category**

1. **Choosing:** the category form has one list of Members and no separate "restricted" setting. It requires at least one Member.
2. **People who join later:** if all Members were selected when the category was saved, new Members are added to it. If only some were selected, new Members stay out. A Member Subset stays one even if everyone outside it leaves the Group.
3. **Storage:** the category stores which of the two cases applies, and Transfers point at the Group's Members. A Transfer can therefore never restrict a category.
4. **Changing the selection:** the change applies from the Current Period. Past Open Periods keep the selection they had. Existing Transfers stay.
5. **Everyone selected has left:** the category stays, with nobody selected, from the month after the last of them leaves. It shows "No Members selected", keeps its amount in the Group's budget and accepts Expenses, but nobody has a quota. It never passes to the whole Group.

**Expenses from outside the selection**

6. Any Member can pay an Expense in any category. It counts in the category total. A payer outside the selection has a quota of €0, so they show as over by what they paid.

**Transfers**

7. **Who can record one:** a Member can record only Transfers that they give or receive. The Owner can record one between any two Members.
8. **Who can take part:** any Member can receive, even from outside the selection, so that a responsible Member can pay back an outsider who paid an Expense.
9. **Limit:** a Transfer can't exceed the giver's quota in that category and Period when it is recorded, after earlier Transfers. Someone with a quota of €0 can't give.
10. **Negative quotas:** a new Transfer never makes a quota negative, but a later change of selection can. If Bea gave €50 and is then removed from the category, her quota becomes −€50, because the others owe her that money.

**For the migration:** the old app's accidental restrictions look the same as deliberate ones, so [the migration ticket](18-migration-switch.md) has to decide how to import restricted categories.

**What the old code does:** a category with no member links applies to everyone, and its first Transfer links all current Members (`provisionUnrestrictedMembers` in `transfer.ts`), which shuts out later joiners. Any Member can record a Transfer between any two others, with no upper limit on the server. In a restricted category, both must be linked. The category card's total leaves out Expenses paid by Members who aren't linked (`budget.ts`).
