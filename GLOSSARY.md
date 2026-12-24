# Calculoides

Calculoides is a shared expense and budget app for household groups. It splits costs in proportion to each person's income.

## Language

### People and groups

**Group**:
A set of people who share budgets and expenses.
_Avoid_: Household, team, account

**User**:
A person's account, which can belong to several **Groups**.
_Avoid_: Account, person

**Member**:
A **User** within one **Group**, with one monthly income there for each **Period**.
_Avoid_: Participant, contributor

**Former Member**:
A **Member** who left or was removed from a **Group**. Their records stay under their name, and they still count in the **Period** in which they left and earlier ones.
_Avoid_: Deleted member, inactive member, ex-member

**Owner**:
The one **Member** who manages the **Group** and may act on behalf of other Members.
_Avoid_: Admin, creator, manager

**Invitation**:
The **Owner**'s offer to one email address to join a **Group** as a **Member**. Only a **User** with that email can accept or decline it.
_Avoid_: Invite, request, join link

**Tenure**:
How long a **Member** has belonged to a **Group** since they last joined. It determines who is suggested as the next **Owner** when the current one leaves.

### Time

**Period**:
One calendar month of a **Group**'s finances. Each **Expense** and **Transfer** belongs to the Period that contains its date. Each Period has its own **Members**, incomes and **Budget Category** amounts.
_Avoid_: Cycle, everything not archived

**Current Period**:
The **Period** that contains today's date in Madrid.
_Avoid_: Open period, active month

**Open Period**:
The **Current Period**, or a past one the **Owner** has not archived. Several can be open at once.
_Avoid_: Current period, pending month

**Archive**:
The **Owner**'s closing of one **Period** that has ended. It keeps a snapshot of the Period as it was and fixes each **Member**'s **Settlement**. The Owner can undo it, which makes the Period an **Open Period** again.
_Avoid_: Reset, settlement, clearing

**Settlement**:
A **Member**'s final net balance for an archived **Period**: what they paid minus their **Budget Quotas**. A positive Settlement means the Member is over quota; a negative one means they are under quota. It doesn't say who pays whom.
_Avoid_: Debt, amount owed

**Monthly Plan**:
A printable summary of a **Period** before any spending: incomes, **Budget Category** amounts and **Budget Quotas**.
_Avoid_: Snapshot, opening report

**Monthly Report**:
A printable summary of an archived **Period** with everything included: the **Monthly Plan**, **Expenses**, **Transfers**, **Settlements** and **Amounts Owed**.
_Avoid_: Snapshot, closing report

**Amount Owed**:
What one **Member** should send another so that a **Period**'s spending in the **Budget Categories** marked for this follows the **Budget Quotas**. It is for reference: nobody records whether it was paid.
_Avoid_: Debt, Settlement, Transfer

### Budgets and expenses

**Income Percentage**:
A **Member**'s share of the **Group**'s total income in one **Period**.
_Avoid_: Share, split ratio

**Budget Category**:
A named kind of planned spending, such as Rent or Groceries, with a target amount for each **Period**.
_Avoid_: Budget, bucket, fund

**Ending Category**:
A **Budget Category** the **Owner** has deleted that stays in use until the **Current Period** ends, because it already has **Expenses** or **Transfers** there.
_Avoid_: Deleted category, archived category

**Member Subset**:
The **Members** who alone are responsible for a **Budget Category**, when it doesn't apply to the whole **Group**. People who join the Group later are not added to it.
_Avoid_: Group, restricted list

**Budget Quota**:
The part of a **Budget Category**'s amount that a **Member** is responsible for in one **Period**, in proportion to the incomes of the Members responsible for that category, or in equal parts when none of them has an income.
_Avoid_: Share, portion

**Expense**:
A record of actual spending in a **Budget Category**, paid by one **Member** on one calendar day, today or earlier.
_Avoid_: Payment, transaction, bill

**Transfer**:
A one-time move of **Budget Quota** between two **Members** within one **Budget Category** and one **Period**, matching money that has already changed hands. The giver's quota goes down and the receiver's goes up.
_Avoid_: Adjustment, quota move

**Record**:
An **Expense** or a **Transfer**.
_Avoid_: Entry, movement, transaction

### Savings

**Savings Goal**:
An amount the **Group** wants to save by a specific month. Its balance carries over from one **Period** to the next.
_Avoid_: Goal, fund, pot

**Contribution**:
The monthly amount a **Member** saves toward a **Savings Goal**.
_Avoid_: Allocation, payment

**Income Split**:
The default state of a **Savings Goal**, in which the **Contributions** are in proportion to the **Members**' incomes, or equal when nobody has an income.
_Avoid_: Auto-split, default allocation, proportional split

**Current Amount**:
The balance already saved toward a **Savings Goal**, as the **Members** entered it.
_Avoid_: Starting amount, saved so far

**Target Date**:
The calendar month by which the **Group** wants to reach a **Savings Goal**.
_Avoid_: Due date, deadline

**Projected Date**:
The calendar month in which the **Group** will reach a **Savings Goal** at its current total of **Contributions**.
_Avoid_: Estimated date, completion date, forecast date
