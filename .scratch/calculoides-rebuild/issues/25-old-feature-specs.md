# Old feature specs

Type: research
Label: wayfinder:research
Status: resolved

## Question

Which requirements in the old app's 13 files in `openspec/specs/` still hold, and which do the resolved tickets replace?

Compare each file with the answers on [the map](../map.md) and list, per file, what the final spec should keep, change or drop. Point out any requirement that no ticket covers. The [Feature inventory](04-feature-inventory.md) already lists where the specs and the old code disagree.

## Answer

Of the 71 requirements, 38 stay, 21 change and 12 drop. The verdict on each one, with its reason, is in `git show research/old-feature-specs:docs/research/old-feature-specs.md`. It comes from reading the specs, tickets and code; nobody ran the app. No spec covers Expenses, the Transfers list, the login and signup forms, Members, Invitations or Archives, so the final spec takes those from the tickets and the [Feature inventory](04-feature-inventory.md).

**Gaps that Tomas settled on 2026-12-23**

1. **Months without records** open in History like any other, so a Monthly Plan can be printed before the first Expense. This changes point 8 of [Archive and history screens](15-archive-history-screens.md).
2. **Who pays whom** appears on the dashboard for the Current Period only and disappears when a past month is selected. Past months show it on their History page, as [Who pays whom](23-who-pays-whom.md) already said.
3. **Categories on a past Open Period:** the dashboard hides New Category, Edit and Delete for everyone. The Owner gets "Correct amount", which changes that month only.
4. **"Complete your profile"** is dropped. Every User has a name in the new app, so nobody can reach that screen.

**Fixed without a question:** the schema had no place for the Income Percentage that an Archive must keep, so `settlements` now has a column for it.

**Carried over as today:** the report marks small behaviours that no ticket mentions as "Detail". They stay as they are, except where the old code has a fault:

- A new Group's card shows 0 Members until a reload. It should show 1.
- Saving Contributions rewrites every customised amount, other Members' included. The new app sends only the ones the User changed, because [Members can change only their own](24-permissions.md).

The report's remaining items are in [Error and loading behaviour](26-error-loading.md), [Tests and CI](27-tests-ci.md) and [Order of the build](28-build-order.md).
