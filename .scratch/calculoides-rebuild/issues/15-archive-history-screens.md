# Archive and history screens

Type: prototype
Label: wayfinder:prototype
Status: resolved
Blocked by: 10

## Question

How should archiving, undoing an Archive, browsing past periods and the two printed documents look?

Keep the current design. Show what the Owner sees before confirming, how undo is offered, and how a past period presents its Settlements and expenses. Also show the shared month selector and the notice for past months that still need archiving, both decided in [What a period is](05-what-a-period-is.md). Include the page layouts of the Monthly Plan and Monthly Report, and where their Print buttons go; [Archive, undo and history rules](10-archive-rules.md) lists what each contains. `AdminPanel.tsx` at `d435deb^` in the old repo has the earlier archive screen.

## Answer

A History page lists every month, and each month has its own page for archiving, undoing and printing. Phones get a History tab. Decided with Tomas on 2026-12-22, from a clickable prototype in three rounds. The chosen one is layout H in `~/Work/tries/2026-12-22-calculoides-archive-screens`: run `bunx next dev -p 3118` there and open `/?variant=H`.

### Navigation

1. **Sidebar:** "History" comes after Savings and before Members. Expenses and Transfers stay separate items.
2. **Phone tab bar:** Dashboard, Records, Savings, History, More. This replaces the tab bar in [Invitation and members screens](14-invitation-members-screens.md).
3. **Records** opens on Expenses, with a switch to Transfers at the top. It exists only on phones.
4. **More** opens a bottom sheet with Members, Groups, Profile, dark mode and Sign Out.

### Month selector and notices

5. **Month selector:** arrows on either side of the month's name, which opens a menu of all months with a "See all months" link to History. It sits beside the page title on the dashboard, Expenses and Transfers.
6. **Months to archive:** a notice on the current month says how many past months are still open, with a "Review" button for each that opens its page. Members who aren't the Owner see the same notice, saying that the Owner can archive them.
7. **Viewing an archived month** on those screens shows a bar saying that nothing in it can change, with a button to its page in History. The Add buttons disappear.

### History

8. **List:** the Current Period first, then the past months. Each row has the month's spending against the budget and a badge: "Current", "To archive" or "Archived". On desktop, archived months also show each Member's Settlement. A month without Expenses or Transfers says "No records", and it opens like any other. It first didn't open, but then nobody could print a Monthly Plan before the first Expense. Tomas changed this on 2026-12-23, in [Old feature specs](25-old-feature-specs.md).
9. **Month page:** budget, spent and unspent; Settlements ("Balances so far" while the month is open); Budget Categories, which expand to each Member's figures; all Expenses; all Transfers. The buttons sit at the top.
10. **Archiving, Owner only:** the Current Period's page has no Archive button. On a past month, a dialog shows each Member's paid amount, quota and Settlement, the number and total of Expenses, and the number of Transfers. It says that records can't change afterwards and that the Archive can be undone at any time.
11. **Undoing, Owner only:** "Undo Archive" on the month page, plus "Undo" in the message shown right after archiving. A dialog says that the Settlements are deleted, the Expenses and Transfers stay, and printed reports may no longer match.

### Printed documents

12. **Print buttons** are at the top of the month page: "Print Monthly Plan" on any month, the current one included, "Print Monthly Report" on archived ones only.
13. **Layout:** plain tables, black on white, with the Group, month, document name and print date at the top.
    - **Members:** income, Income Percentage, quota and what is left after it. The report adds paid and Settlement.
    - **Budget Categories:** amount and one quota column per Member. The report adds spent.
    - **Expenses and Transfers:** report only, one table each.

**Rejected:** using the dashboard itself as the history, with no new page; one long review page per month with the Archive button at the end; documents with one block per Member. For phones: a menu button at the top of the screen, Members as a tab, and History inside More.
