# Calculoides rebuild

Status: ready-for-agent
Type: spec

This spec combines the 28 resolved tickets on [the map](map.md). It uses the terms in [the glossary](../../GLOSSARY.md). Three reference files are part of it: [schema.sql](assets/schema.sql) (every table, key, constraint and index), [oxlintrc.json](assets/oxlintrc.json) (the lint config) and the [permissions table](#permissions) below. If this spec leaves a detail out, the linked ticket holds it.

## Problem Statement

Members of a Group use Calculoides to split shared costs in proportion to their incomes. The current app lets them down in four ways:

- **Missing features.** A Group can't gain a second Member from the app, because nothing sends or answers Invitations. Nobody can archive a month, see past Settlements, change the Owner, rename or delete a Group, or choose which Members a Budget Category applies to. On phones, nobody can sign out, open Profile or switch to dark mode.
- **Wrong or inconsistent figures.** Different screens count different months. A raise today rewrites the quotas of earlier months that are still open. The first Transfer in a category shuts out anyone who joins later. In the deployed version, Transfers don't change the dashboard's balances, and saving a category deletes its Transfers.
- **Lost history.** Removing a Member deletes their Expenses and Settlements. "Delete all" erases archived records, and any Member can press it.
- **Unreliable accounts and errors.** A password reset works only in the browser that asked for it, and several failed saves look as if they worked.

Members also want to know who should send money to whom, and to print a month's plan and its final report.

## Solution

A new Calculoides at the same address, with the same look, in which:

- Each calendar month is a Period with its own Members, incomes, categories and budget. A change applies from the Current Period and never rewrites an earlier month.
- The Owner invites people by email, runs the Group from one Members page, and archives months that have ended. An Archive can be undone at any time.
- A History page keeps every month, readable and printable by every Member.
- A dashboard section shows who should send what to whom for the categories marked for it.
- Leaving a Group never deletes what a Member recorded.
- Every feature works on phones and desktop.
- Users log in with their current email and password, and find their Groups, Budget Categories and Savings Goals in place. Expenses and Transfers start fresh in the month of the switch.

## User Stories

### Accounts

1. As a visitor, I want to sign up with my name, email and password, so that I can use the app.
2. As a visitor, I want signup to tell me to check my email, so that I know what to do next.
3. As a new User, I want the confirmation link to log me in, so that I don't type my password again.
4. As a new User, I want the confirmation link to work on any device, so that I can sign up on my laptop and confirm on my phone.
5. As an unconfirmed User, I want a login attempt to send me a new link and to tell me to check my inbox, under the same message as a wrong password, so that I'm not stuck and nobody learns which emails have accounts.
6. As a visitor who signs up again before confirming, I want my latest name and password to count and earlier links to stop working, so that nobody else can set the password of my account.
7. As a User who signs up with an email that already has an account, I want the email to say so and link to login and password reset, so that I can get in without the page revealing that the account exists.
8. As a User, I want to stay logged in for 30 days, renewed as I use the app, so that I rarely have to log in.
9. As a User, I want to request a password reset and open its link on any device, so that I can recover my account.
10. As a User, I want a reset to log out every device, so that someone who knew the old password loses access.
11. As an unconfirmed User, I want a password reset to confirm my email too, so that I don't have to prove access to my inbox twice.
12. As a User with an expired link, I want the page to offer a new one, so that I can continue.
13. As a User, I want to change my password after entering the current one, so that nobody at my open laptop can change it.
14. As a User, I want a password change to log out my other devices but not this one, so that I'm safe without being interrupted.
15. As a User, I want to change my display name, so that others recognise me.
16. As a User, I want to change my email with my current password and a link sent to the new address, so that neither a typo nor someone at my open laptop can lock me out.
17. As a User, I want a notice at my old address when my email changes, so that I notice if someone else did it.
18. As a User, I want signup and email changes to say when the email couldn't be sent, so that I can try again.
19. As a User, I want to sign out on phones and desktop, so that nobody else on the device sees my data.
20. As a User on a shared device, I want signing out to clear all cached data, so that the next person can't see my figures.
21. As a User whose login expired, I want to log in and return to the same screen, so that I don't lose my place.
22. As an existing User, I want my current password to work after the switch, even if it has fewer than 8 characters, so that nothing changes for me.

### Navigation and appearance

23. As a Member on desktop, I want a sidebar with Dashboard, Expenses, Transfers, Savings, History, Members and Groups, so that every section is one click away.
24. As a Member on a phone, I want tabs for Dashboard, Records, Savings, History and More, so that I can reach everything with my thumb.
25. As a Member on a phone, I want Records to open on Expenses with a switch to Transfers, so that both fit under one tab.
26. As a Member on a phone, I want More to open a sheet with Members, Groups, Profile, dark mode and Sign Out, so that I have what desktop has.
27. As a User outside a Group on a phone, I want the tabs Groups and More, so that I can still reach Profile, dark mode and Sign Out.
28. As a User in several Groups, I want switching Group to keep me in the same section, so that I can compare them. From a single month's page, I want the other Group's History list.
29. As a User, I want dark mode to be remembered and to follow my device until I choose, so that the app looks right without a flash of the wrong theme.
30. As a desktop User, I want to collapse the sidebar and have that remembered, so that I have more room.

### Groups and Members

31. As a User, I want a list of my Groups with my role, member count, total income and avatars, so that I can pick one.
32. As a User, I want to create a Group by name and see it at once with 1 Member, so that I can start.
33. As a User without Groups, I want an empty state that offers to create one, so that I know how to begin.
34. As a Member, I want a Members page with everyone's name, email and an Owner badge, so that I know who is in the Group.
35. As an Owner, I want to rename the Group, so that its name stays right.
36. As an Owner, I want to make another Member the Owner, so that someone else can run the Group.
37. As an Owner, I want to remove a Member after seeing their balance for each Open Period, so that I know what is unsettled.
38. As a Member, I want to leave a Group after seeing my balance for each Open Period, so that I leave knowingly.
39. As an Owner who is leaving, I want to choose the next Owner, with the Member of longest Tenure preselected, so that the Group keeps an Owner.
40. As the last Member, I want the app to offer deleting the Group instead of leaving, so that no Group is left without Members.
41. As a Member, I want the records of a Former Member to stay under their name, so that past months still add up.
42. As a Member, I want a Former Member to keep their quotas for the month they left, so that my quotas change only from the next month.
43. As a Former Member who rejoins, I want to continue my old Member record, so that my history stays mine.
44. As an Owner, I want to correct records in a Former Member's name in Open Periods that still count them, so that mistakes don't stay forever.
45. As an Owner, I want to delete the Group by typing its name, after a suggestion to print Monthly Reports first, so that I can't do it by accident.
46. As an Owner on a phone, I want the Members page split into Members, Invitations and Settings, so that I see one thing at a time.

### Invitations

47. As an Owner, I want to invite someone by email, so that they can join.
48. As an Owner, I want to see unanswered, expired, declined and unsent Invitations, so that I know where each one stands.
49. As an Owner, I want to resend an Invitation with a new link and 7 more days, so that a lost email isn't a problem.
50. As an Owner, I want to cancel an Invitation, so that its link stops working at once.
51. As an Owner, I want to remove expired and declined Invitations, so that the list stays short.
52. As an Owner who invites the same email twice, I want the app to offer a resend, so that there are no duplicates.
53. As an Owner who invites a current Member, I want the app to say so, so that I don't send a useless email.
54. As an Owner, I want to be told when the email failed, so that I can resend it.
55. As an invited person who is logged out, I want the link to show the Group, who invited me and which email they used, with "Create account" and "Log in", so that I can decide.
56. As an invited person, I want signing up through the link to confirm my email, so that I don't need a second email.
57. As an invited person logged in with another email, I want the page to name both emails and offer to log out and continue, so that I can use the right account.
58. As a User, I want my unanswered Invitations at the top of My Groups, so that I can answer without the email.
59. As an invited User, I want to enter my monthly income and press Join on one card, so that my quotas are right from the start.
60. As an invited User, I want to decline, so that the Owner knows I'm not joining.
61. As a person with a link that no longer works, I want a page that tells me to ask the Owner for a new Invitation, without naming the Group.
62. As a Member who reopens the link I accepted, I want to go straight to the Group.

### Months

63. As a Member, I want the dashboard, Expenses and Transfers to open on the Current Period, so that I see what matters now.
64. As a Member, I want one month selector shared by those screens, so that they always show the same month.
65. As a Member, I want each month to have its own full budget, so that skipped Archives don't mix months.
66. As a Member, I want a record to count in the month of its date, so that late entries land in the right month.
67. As a Member adding a record while viewing a past month, I want the date to start on that month's last day, so that I rarely change it.
68. As a Member, I want the app to refuse future dates, so that nobody records spending that hasn't happened.
69. As a Member travelling abroad, I want "today" to follow Madrid, so that everyone in the Group shares the same month.
70. As a Member, I want the app to work normally when nobody opened it for months, so that skipped months still exist with the right figures.

### Dashboard and incomes

71. As a Member, I want to see the Group's total income and each Member's Income Percentage, so that I understand the split.
72. As a Member, I want to change my own income from the Current Period on, so that my quotas follow my salary.
73. As an Owner, I want to change several incomes and save them together, so that either all of them change or none do.
74. As an Owner, I want to correct an income in a past Open Period for that month alone, so that its Settlement is right.
75. As a Member, I want to see the Remaining Balance in total and per Member, so that I know what is left after the budget.
76. As a Member, I want the 5 latest Expenses and the 5 latest Transfers of the selected month, so that I can see recent activity.
77. As a Member, I want to add an Expense from the dashboard, so that it takes seconds.
78. As an Owner, I want a notice of past months waiting for an Archive, with a button for each, so that I don't forget them.
79. As a Member who isn't the Owner, I want the same notice to say that the Owner can archive them, so that I know whom to ask.

### Budget Categories

80. As a Member, I want to create a Budget Category with a name, icon and amount, so that we can plan spending.
81. As a Member, I want to choose which Members a category applies to, so that people pay only for what concerns them.
82. As a Member, I want a category that applies to everyone to include people who join later, so that I don't have to edit it.
83. As a Member, I want a Member Subset never to grow by itself, so that a deliberate choice stays.
84. As a Member, I want to edit a category from the Current Period on, so that past months keep their figures.
85. As a Member, I want to see how much of each category is spent, and expand it to see each Member's percentage, quota, spending and what is left.
86. As a Member, I want "See expenses" inside a category to open Expenses filtered by that category and month.
87. As a Member, I want a category whose Members have all left to stay and say "No Members selected", so that it never silently becomes everyone's.
88. As an Owner, I want to delete a category without losing its records, so that past months stay correct.
89. As an Owner, I want a deleted category that already has records this month to stay until the month ends, with "Keep category" to change my mind.
90. As an Owner, I want to correct a category's amount in a past Open Period for that month alone.
91. As a Member, I want a failed save to keep the dialog open with my input and an error, so that I can try again.

### Expenses

92. As a Member, I want to add an Expense with a description, amount, date and category, so that my spending counts.
93. As a Member, I want to pay an Expense in any category, even one that isn't mine, so that I can help out.
94. As a Member, I want to edit and delete Expenses I paid, so that I can fix my mistakes.
95. As an Owner, I want to add, edit and delete anyone's Expenses and change who paid, so that I can correct the month.
96. As a Member, I want to filter Expenses by Member, category and dates, across months if I choose dates, so that I can find one.
97. As a Member, I want "Total" to add up every match and not only the visible page, so that I can trust it.
98. As an Owner, I want to delete all Expenses of the open month on screen, after typing `DELETE` in a dialog that shows the month and the count.

### Transfers

99. As a Member, I want to record a Transfer that I give or receive, so that the quotas match money that changed hands.
100. As an Owner, I want to record a Transfer between any two Members.
101. As a responsible Member, I want to give quota to a Member outside the category, so that I can pay back someone who paid for us.
102. As a Member, I want a Transfer above the giver's quota to be refused, so that nobody gives what they don't have.
103. As a Member, I want to delete a Transfer I gave or received and record it again, so that I can fix it.
104. As a Member, I want to see Transfers by month and filter them by Member and category, so that I can check them.
105. As an Owner, I want to delete all Transfers of the open month on screen, after typing `DELETE` in a dialog that shows the month and the count.

### Who pays whom

106. As a Member, I want to mark a category with "Show who owes whom", so that bills one person pays in full are split.
107. As a Member, I want to see who should send how much to whom, in as few payments as possible, so that we can settle.
108. As a Member, I want to see my own payments first.
109. As a Member, I want never to owe more than my quotas, so that someone else's overspending isn't my bill.
110. As a Member, I want the section to say that the app doesn't track these payments, so that I don't expect it to.

### Savings

111. As a Member, I want to create a Savings Goal with a name, icon, target, amount already saved and target month.
112. As a Member, I want each Contribution to follow our Income Percentages by default, so that saving is fair.
113. As a Member, I want to customise my own Contribution and see the new Projected Date before saving.
114. As a Member, I want to reset my Contribution to Income Split, and undo that before saving.
115. As an Owner, I want to customise or reset anyone's Contribution.
116. As a Member, I want a warning when my Contributions to all goals together exceed what is left of my income, without being blocked.
117. As a Member, I want to see whether a goal is On Track, how many months late it is, or that it will never finish.
118. As a Member, I want a goal whose target month has arrived to stay open and ask for the remainder until someone picks a later month.
119. As a Member, I want to edit any field of a goal, so that it stays realistic.
120. As an Owner, I want to delete a goal after confirming.

### Archive, History and printing

121. As a Member, I want a History page with every month, its spending against its budget, and whether it is current, waiting or archived.
122. As a Member, I want each month's page to show its budget, Settlements, categories, Amounts Owed, Expenses and Transfers.
123. As a new Member, I want to see months from before I joined, so that I know the Group's history.
124. As an Owner, I want to archive a month that has ended after seeing each Member's paid amount, quota and Settlement.
125. As an Owner, I want to archive months in any order, so that one missing receipt doesn't block the rest.
126. As an Owner, I want to undo any Archive at any time, so that I can fix a mistake.
127. As a Member, I want an archived month to stay exactly as it was, whatever changes later.
128. As a Member, I want to print a Monthly Plan for any month, even one without records, so that we agree before spending.
129. As a Member, I want to print a Monthly Report for an archived month, so that I can send it.

### Loading, errors and other people's changes

130. As a User, I want screens to show the data they have and refresh in the background, so that I don't wait.
131. As a User, I want each dashboard section to load and fail on its own, with a Retry button, so that one fault doesn't hide the rest.
132. As a User, I want a Reload button on Groups, the dashboard, Expenses, Transfers and Savings.
133. As a User, I want a notice when figures may be out of date, so that I don't rely on them.
134. As a User, I want nothing to look saved before the server confirms it.
135. As a User whose connection dropped during a save, I want to try again without creating a duplicate.
136. As a User whose save is refused because the month was archived or the record was deleted, I want to be told why and still be able to copy what I typed.
137. As a User who opens a Group I can't access, I want a clear message and a way back to Groups.
138. As a User, I want an empty list to say what is missing and offer to add the first item, if I'm allowed to.

### Switch and operation

139. As a Member, I want to be told beforehand when the switch happens and what doesn't move.
140. As Tomas, I want to rehearse the import on a copy of the real data, so that the switch holds no surprises.
141. As Tomas, I want to confirm for each restricted category whether the restriction was deliberate.
142. As Tomas, I want the switch to stop if any figure differs from the old database.
143. As Tomas, I want to be able to go back to the old app for 30 days.
144. As Tomas, I want one command that checks, migrates and deploys, so that nothing broken goes live.
145. As Tomas, I want one command that runs every check, on my machine and on each pull request.

## Implementation Decisions

### Stack

- **App:** TypeScript, TanStack Start on Nitro, deployed to Vercel in Frankfurt on Node 26. Bun runs installs and scripts. The app must pin its Node version, because Nitro otherwise picks Vercel's beta Bun runtime.
- **Database:** Postgres 19 on Neon in Frankfurt, through Drizzle 1.0 RC with an exact pinned version. The app uses `node-postgres` with one shared pool on the pooled address, a small second one only for the lock on a User's account, and `sslmode=verify-full`. Migrations use the direct address.
- **Drizzle and Better Auth traps:** pass the pool as `drizzle({ client: pool })`, because rc.6 silently ignores `drizzle(pool)`. Use Better Auth's Drizzle adapter from its `relations-v2` entry, with `transaction: true`, which is off by default.
- **Auth:** Better Auth inside the app, with its tables in the same database and UUIDs as IDs.
- **Versions:** the latest release, or the LTS line where one exists.

### Modules

| Module | Responsibility | May not depend on |
|---|---|---|
| Calculations | Pure functions in whole cents: Income Percentages, Budget Quotas, Settlements, Amounts Owed, Income Split, Projected Date | Screens, server, database |
| Calendar | The only place that reads today's date; works out the Current Period in Madrid | Screens, database |
| Money | The only place that rounds and formats money | Screens, server, database |
| Periods | Creates missing months; locks a Period and checks that it is open before a write | Screens |
| Permissions | Answers whether this User may do this to this record in this month | Screens |
| Server functions | One per action or read; the only way from a screen to data | Screens |
| Email | React Email templates and one sender per environment | Screens |
| Settings | The only place that reads environment variables; refuses to start without the required ones | Everything else |
| Screens | Routes, dialogs, and one shared rule for loading and saving | Database |

Fallow enforces these boundaries.

### Data model

[schema.sql](assets/schema.sql) is the reference. The decisions behind it:

- **A Period is one Group's calendar month.** It holds its own copy of each Member's income and of each category's name, icon, amount, selection and "Show who owes whom" setting. A category's own table holds only its identity, so it can be followed across months.
- **Records point at the Period's copy.** The database therefore refuses a payer, giver, receiver or category that doesn't count in that month. It works out a record's month from its date.
- **Creating months:** the first request in a new month copies the previous one, without Former Members and Ending Categories, and fills in any skipped months. This happens before any other change to the Group. Creating a Group also creates its first Period.
- **Writing to a Period:** every write goes through one function that locks the Period and checks that it is open, so an Archive and a new Expense can't collide.
- **Amounts** are whole cents in integer columns. **Emails** are lowercase. **Dates** are calendar days without a time.
- **Former Members** keep their Member row, with a leaving date. Rejoining clears it and restarts Tenure.
- **Invitations** store only a hash of the link's token. "Expired" is worked out from the date.
- **Contributions:** only customised amounts are stored.
- **Deleting a Group** takes one transaction, in this order: Expenses, Transfers, Periods, Group. A single delete of the Group fails.

The database enforces how records fit together, at most one Owner per Group, valid amounts, and one unanswered or declined Invitation per email and Group. The app enforces that archived months don't change, that there are no future dates, the Transfer limit, that every Group has an Owner, and permissions.

### Which month a change applies to

| Change | Applies to |
|---|---|
| Income, category amount, icon, selection, "Show who owes whom", new category | The whole Current Period and later ones |
| Category name | Every Open Period |
| Someone joins | The month they join, with full quotas, and later ones |
| Someone leaves | Quotas from the next month; access and Contributions at once |
| Owner's correction of an income or category amount in a past Open Period | That month only |

- Transfers stay as recorded when an income, amount or selection changes, even if a quota becomes negative.
- Past Open Periods never change by themselves. Changes can't be scheduled.
- Leaving and rejoining in the same month doesn't change that month's quotas, unless the Member enters a different income.
- On a past Open Period, the dashboard hides New Category, Edit and Delete for everyone and gives the Owner "Correct amount".

### Calculations

- **Income Percentage:** one decimal, always adding up to 100.0, by largest remainder.
- **Budget Quota:** the category's amount split by the incomes of its responsible Members, by largest remainder, so the quotas add up exactly to the amount. Transfers then move quota from giver to receiver. A Member with an income of 0 has a quota of €0, unless no responsible Member has an income: then the amount is split equally among them.
- **Rounding ties:** the higher income goes first, then the lower ID, so results never depend on row order.
- **Settlement:** total paid minus total quota after Transfers, across every category.
- **Remaining Balance and savings ceiling:** for a Member, both are their income minus their total quotas after Transfers. The total Remaining Balance is total income minus every category's amount, so a category with "No Members selected" lowers it too. The ceiling always uses the Current Period, whichever month is on screen.
- **Amounts Owed:** for each marked category:
  1. A Member's part is their quota after Transfers. If the Group spent less than the amount, part = quota × spent ÷ amount.
  2. Spending above the amount stays with whoever paid. If several Members paid, they share the extra in proportion to what each paid.
  3. Across all marked categories, each Member's payments (without the extra) minus their parts gives one difference. Members below zero send money to Members above zero, in as few payments as possible.
  4. Categories with "No Members selected" or an amount of €0 are skipped, even if they have Transfers. Former Members count in the month they leave.
- **Income Split:** the remaining amount divided by the months remaining, rounded up to the next cent, then split by income like a Budget Quota. It uses the incomes, not the rounded Income Percentages, so equal incomes give equal Contributions. Leftover cents go one each to different Members, starting with whoever lost most to rounding.
- **Months remaining** leaves out the Current Period and the target month. With no full month left, Income Split asks for the whole remainder in one Contribution.
- **Projected Date** is the month of the last Contribution needed, counting from next month. A goal is On Track if that is the target month or earlier. The earliest target anyone can pick is next month.

Worked example for Amounts Owed, with a 50/30/20 split. A pays Rent (€1,500), B pays Utilities (€200) and C pays Netflix (€20), each exactly on budget:

| | A | B | C |
|---|---|---|---|
| Parts | €860 | €516 | €344 |
| Paid | €1,500 | €200 | €20 |
| Difference | +€640 | −€316 | −€324 |

B sends A €316, and C sends A €324.

### Permissions

The server checks every action. The screens also hide actions the person can't do. Former Members and outsiders can do nothing in the Group.

| Action | Member | Owner |
|---|---|---|
| Add or edit an Expense | Only ones they paid | Any |
| Change who paid an Expense | No | Yes |
| Delete an Expense | Only ones they paid | Any |
| Record or delete a Transfer | Only ones they give or receive | Any |
| Edit a Transfer | No | No |
| "Delete all" in one Open Period | No | Yes |
| Create or edit a Budget Category, from the Current Period on | Yes | Yes |
| Delete a Budget Category, or "Keep category" | No | Yes |
| Correct a category amount in a past Open Period | No | Yes |
| Change an income, from the Current Period on | Their own | Anyone's |
| Correct an income in a past Open Period | No | Yes |
| Create or edit a Savings Goal | Yes | Yes |
| Delete a Savings Goal | No | Yes |
| Customise or reset a Contribution | Their own | Anyone's |
| See every Period and print | Yes | Yes |
| Archive and undo | No | Yes |
| Leave | Yes | Yes, after choosing the next Owner |
| Remove another Member | No | Yes |
| See and manage Invitations | No | Yes |
| Rename the Group or change its Owner | No | Yes |
| Delete the Group | No | Yes |

- The rules for Expenses and Transfers are the same in past Open Periods. Archived Periods refuse changes from everyone.
- Only the Owner can record anything in a Former Member's name, and only in Open Periods that still count that person. A current Member can still delete a Transfer they had with a Former Member.
- A change of Owner takes effect at once, without the new Owner's approval. When an Owner leaves, the handover and the departure succeed or fail together.

### Accounts

- A login is refused until the email is confirmed. Confirmation links last 24 hours, reset links 1 hour, logins 30 days.
- New passwords need at least 8 characters, with no other rule.
- No page reveals whether an email has an account. Signup and email change always show their usual message for a taken email. The reset page shows its usual message even if sending failed, and the app logs the failure. One exception, accepted by Tomas on 2026-12-24: while email is down or slow, a logged-in User who changes their email can tell a taken address from a free one.
- A login with an unconfirmed email looks like a wrong password: "Incorrect email or password, or the email isn't confirmed yet. Check your inbox." The attempt counts, the refusals and roughly the response time match too, whether or not the new link could be sent. With the right password the app also sends that link. Otherwise, signing up with someone's email and then logging in would show whether it has a confirmed account. Decided with Tomas on 2026-12-24.
- Asking for a new confirmation link answers the same whether or not one was sent, without waiting for it.
- An email change needs the current password. Wrong ones count together with those of a password change.
- An email change to an address with a confirmed account changes nothing and sends nothing. If only an unconfirmed signup holds the address, opening the link replaces that signup. The old email stays in use until the new one is confirmed.
- Better Auth needs our own code for three rules: a reset confirms the email, a second signup replaces the first one's name and password, and the old address gets a notice.
- Every email comes from `Calculoides <no-reply@calculoides.com>` through Resend.

### Invitations

- An Invitation belongs to the Group, lasts 7 days from the last send and works only for a User whose confirmed email matches, ignoring case.
- Resending keeps the Invitation, replaces its link and restarts the 7 days.
- Opening a link never answers the Invitation. Accepting and declining both need a login.
- Joining requires an income, which can be 0 on purpose.

| From | Can become |
|---|---|
| Unanswered | Accepted, declined, cancelled or expired |
| Expired | Unanswered again by resending, or removed |
| Declined | Removed, or replaced by a new Invitation to that email |
| Accepted, cancelled | Nothing |

### Archive and History

- The Owner archives one Period at a time, only after it has ended in Madrid. A Period without records is never listed as waiting.
- An Archive saves its results: each Member's Income Percentage, paid amount and quota; each category's quotas before Transfers; and the Amounts Owed. A later fix to a calculation can't change an archived month.
- An Archive uses the data at the moment the Owner confirms, even if the month changed after the dialog opened.
- Undo deletes the saved results and reopens the Period with its own incomes, Members and categories. Nothing logs undone Archives.
- The Monthly Plan is available for any Period, and the Monthly Report only for archived ones. Both open the browser's print window with plain black-on-white tables and need no dependency. [Archive, undo and history rules](issues/10-archive-rules.md) lists their contents.

### Deleting

Deletes are permanent, ask for confirmation and are refused in archived Periods. Only deleting the Group removes archived months. "Delete all" asks the Owner to type `DELETE`, for Expenses and Transfers alike. Cancelling, removing and declining an Invitation act at once, because the Owner can send a new one.

A deleted Budget Category leaves archived and past Open Periods unchanged. It leaves the Current Period at once if it has no records there. Otherwise it becomes an Ending Category, which still accepts records until the month ends.

### Screens

Keep the current look. The clickable prototypes show the new screens. They live in `~/Work/tries`, and each is started with `bunx next dev -p <port>`:

| Screens | Folder | Port and layout |
|---|---|---|
| Members, Invitations, Group settings, joining | `2026-12-22-calculoides-members-screens` | 3117, `/?variant=D` |
| History, month page, printing, phone tabs | `2026-12-22-calculoides-archive-screens` | 3118, `/?variant=H` |
| Phone menu outside a Group | `2026-12-22-calculoides-account-menu` | 3119, `/?variant=A` |

- Shared parts keep today's behaviour: dialogs become bottom sheets on phones, money colours stay, and progress is drawn without a chart library.
- Who pays whom appears on the dashboard for the Current Period only, and on each month's History page. It is hidden when no category is marked, and says "Nobody owes anything" when everything is even.
- Viewing an archived month shows a bar with a link to its History page, and the Add buttons disappear.
- Expenses and Transfers show 25 rows per page.
- Behaviour that no ticket mentions stays as today. The [feature inventory](issues/04-feature-inventory.md) and the [old feature specs](issues/25-old-feature-specs.md) list it, including the faults that must not be copied.

### Loading and saving

- **Loading:** a skeleton where the shape is known, a spinner elsewhere, never "Loading…" text. One Group's or month's figures never appear under another's name.
- **Freshness:** data is fresh for 30 seconds, then reloads when a screen opens, the window regains focus or the connection returns. There is no polling. Unused copies are kept for 30 minutes.
- **Failed loads:** one automatic retry, then a message with Retry in that section. Older data stays on screen under "Couldn't refresh. These figures may be out of date."
- **Saves:** no optimistic changes and no automatic retries. The button shows "Saving…" and can't be pressed twice. Success closes the dialog and refreshes the Group's data. Failure keeps the dialog open with the input.
- **No duplicates:** each new record gets its ID when its dialog opens.
- **Several incomes or Contributions** go in one request that saves all or none, and it contains only the rows the User changed.
- **Conflicts:** the last save wins, without a warning. If the month was archived, the record deleted or the permission lost, the dialog explains why, disables Save and refreshes the data behind it.

### Environments and deploys

- There are two permanent environments, local and production, and one temporary rehearsal. There are no preview deployments.
- Every environment sets its own auth address and auth secret. Local development uses a Postgres 19 container with made-up data, prints email links in the terminal and saves each email as an HTML file.
- `bun run deploy` runs on Tomas's machine. It stops on uncommitted changes, on a `main` that differs from GitHub, or on a failed check. It then migrates production, deploys, and confirms that the login page loads and the app reaches its database. If that last check fails, it shows how to return to the previous version and doesn't go back by itself.
- Vercel's build never changes the database. Production secrets are Vercel Secrets with a copy in the Bitwarden vault. The direct database address is only in the vault.
- The repo becomes public in step 1, after an agent scans its whole history. Only `main` and short branches exist, merged through pull requests. Real data never goes into Git.
- The only backup is Neon's 6-hour restore.

### Migration and switch

- **What moves, with its IDs:** Users with their password hashes, Groups and Owners, Members with join dates and incomes, Budget Categories, and Savings Goals with customised Contributions. The month of the switch is the first Period. No Expense or Transfer moves.
- **What stays behind:** the Demo Group and Users who belong to no other Group, once Tomas confirms it is the right one.
- **Passwords:** bcrypt hashes are copied unchanged. Better Auth's password check accepts them, and each one becomes scrypt at the next login.
- **Import:** one script reads Supabase and writes to an empty Neon database in one transaction. It stops if two emails differ only in capitals, an amount breaks the new limits, an Owner isn't a Member, or a restricted category has no answer from Tomas.
- **Comparison:** a second script checks incomes, category amounts, Savings Goals and Contributions to the cent against the old database, and Budget Quotas against the old `develop` calculation run without Transfers. A category where no responsible Member has an income is the one intended difference: its old quotas are €0, and its new ones are equal. Any other difference stops the switch.
- **Rehearsal, switch and going back** follow [Migration, switch and rollback](issues/18-migration-switch.md) step by step.

### Order of the build

Tomas reviews each step before the next starts. A step isn't finished until its untested items are proven.

| Step | Delivers | Must prove |
|---|---|---|
| 1. Foundation | Sign up, confirm and create a Group on the deployed app; theme, navigation, checks, public repo | Better Auth with plural table names; `sslmode=verify-full`; the deploy command with the vault; the commit hook; the GitHub workflow and its blocking of keys; the type check's speed; Fallow's rules about exceptions |
| 2. Data and calculations | Full schema, months, calculations, the locked write; tests only | The schema in Drizzle; filling in skipped months; two writes at the same time; Fallow's mutation testing |
| 3. Accounts and Groups | Users, Members, Invitations | A second signup before confirming; a reset that confirms the email; the notice about an email change |
| 4. Budget and records | Dashboard, Budget Categories, Expenses, Transfers, Who pays whom | Nothing |
| 5. Savings | Savings Goals and Contributions | Nothing |
| 6. History | Archive, undo, month pages, printing | Nothing |
| 7. Migration and switch | Import, comparison, rehearsal, switch | The import and the hashes on real data; the rehearsal's email limit; pausing and resuming the old app; whether both Vercel projects share an account |

[Order of the build](issues/28-build-order.md) says what goes where when a feature spans steps. Until the switch, production runs at its `vercel.app` address with made-up data.

## Testing Decisions

A good test calls the app the way a person or a screen does and checks what comes back. It doesn't check which internal function ran, and it survives a rewrite of the code behind the seam. Tests set today's date themselves.

**Three seams,** settled in [Tests and CI](issues/27-tests-ci.md). Use the highest one that can show the behaviour:

1. **Browser journeys** for what only the whole app can show. They run in Chromium against the production build and a local database.
2. **Server functions,** called directly against a real Postgres 19 container, never a fake database. Most rules are tested here: permissions, months, Archives, Invitations, deletes, refused saves, and two writes at the same time.
3. **Calculations,** as pure functions without a database, because they have many number cases.

The six journeys:

1. Sign up, confirm the email, create a Group, invite someone, and have them join.
2. Reset a password and log in again.
3. Add a category, an Expense and a Transfer, then check the dashboard and Who pays whom. This one also runs at phone size.
4. Create a Savings Goal and customise a Contribution.
5. Archive a month, open its Monthly Report, and undo.
6. Sign out and check that no cached data remains.

**Required tests**

- One test goes through every row of the permissions table as Owner, Member, Former Member and outsider, covering whose record it is, and past and archived months. It starts in step 3 and must be complete in step 6.
- Leaving a Group deletes the Member's customised Contributions. The database doesn't do this by itself, because Former Members keep their row.
- The server refuses changes to archived months, from step 2 on.
- The import and comparison scripts run on made-up data before the rehearsal.
- Shared components that are ported keep their behaviour tests. Hidden buttons get only a few screen tests.

**Prior art:** this repo has no code yet. The old repo's tests for quotas, rounding, Transfers, projections and Income Split carry over, rewritten in cents and for the new month rules. Its other tests are replaced by new ones written from the tickets.

**Checks**

| When | What runs |
|---|---|
| Every commit | Oxfmt check, Oxlint with type-aware rules, type check and Fallow, on the whole project |
| `bun run check` | The same, plus all tests, the build and the six journeys |
| Pull requests, on GitHub | The same as `bun run check`, in parallel jobs, which must pass before merging |
| `bun run deploy` | `bun run check` first |

- Every enabled Oxlint rule is an error. An exception names its rule and gives a reason.
- Fallow blocks unused code, duplicated blocks, crossed module boundaries, a second file that reads today's date or rounds money, and functions above its default complexity limits.
- There is no coverage target.
- Fallow's security scan runs by hand before the switch.

## Out of Scope

- Currencies other than the euro, and other interface languages.
- Social login.
- Recurring expenses.
- Receipts (photos or PDFs attached to Expenses).
- A new design system. Tomas will change the design later.
- Deleting a User account.
- Scheduled changes to incomes or category amounts.
- Tracking whether Members paid each other: no "Mark as paid", reminders or Transfers created from Amounts Owed.
- A trash or an undo for deletes, and a log of undone Archives.
- Join date and income in the member list, and remembering the last Group.
- The "Complete your profile" screen, because every User now has a name.
- Backups beyond Neon's 6-hour restore, preview deployments and automatic deploys.
- Moving old Expenses and Transfers, and copying new data back to the old app after a rollback.

## Further Notes

- **Gaps filled while writing this spec.** No ticket covers these. Tomas approved them on 2026-12-23:
  - If every Member responsible for a category has an income of 0, its amount is split equally among them, and Who pays whom counts it like any other. Tomas decided this on 2026-12-24, after step 2 was built. In the old app these quotas are €0.
  - If every Member of the Group has an income of 0, Income Split divides equally.
  - "Delete all" needs the same typed confirmation for Expenses and Transfers. Today only Expenses has it.
  - A new category icon applies from the Current Period, like the amount. Only the name changes in every Open Period.
  - The module table is new. The tickets settle only that calculations stay pure, that screens never import database code, and that one file each reads today's date and rounds money.
- **What only Tomas can do:** create the final Neon and Vercel projects, the Resend key and the vault entries (step 1), publish the repo (step 1), run each deploy, review the restricted categories (step 7), and run the switch.
- **Old app:** it lives at `/home/tomas/Work/calculoides`, stays live until the switch and must not be changed. Its behaviour on `develop`, not the deployed version, is the reference for "as today".
- **Research** is in [`docs/research/`](../../docs/research/), and the tickets link to it.
- **Next:** split this spec into build tickets, step by step.
