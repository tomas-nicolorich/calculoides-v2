# Old feature specs compared with the rebuild decisions

Researched 2026-12-23 for the ticket "Old feature specs". Everything comes from
reading files. No app, test or build was run.

## How to read this

- **Keep:** the behaviour goes into the final spec. File paths, Next.js and
  Supabase wording drop.
- **Change:** the behaviour goes in, altered by the ticket named.
- **Drop:** nothing to carry, either because a ticket replaces it or because it
  only describes old code.
- **Not covered** says no ticket decides it. `Q1` to `Q4` are questions for
  Tomas. `Detail` carries over as today unless someone objects. `26`, `27` and
  `28` belong in those open tickets. `-` means a ticket covers it, or there is
  nothing left to decide.

Spec paths are relative to `/home/tomas/Work/calculoides/openspec/specs/`. Code
paths are relative to `/home/tomas/Work/calculoides`, with `D` =
`app/(app)/dashboard/[groupId]` and `S` = `app/(app)/savings/[groupId]`. Code
line numbers are the working tree (`develop` plus uncommitted changes).
"Deployed" means `main` at `8d1cf05`, which the ticket "Feature inventory"
recorded as production (T04:32).

Tickets are in `.scratch/calculoides-rebuild/issues/`. `T06:18` means line 18 of
ticket 06.

| Ref | Title | File |
|---|---|---|
| T04 | Feature inventory | `04-feature-inventory.md` |
| T05 | What a period is | `05-what-a-period-is.md` |
| T06 | What happens when a member leaves | `06-member-leaves.md` |
| T07 | Invitation rules | `07-invitation-rules.md` |
| T08 | Signup, confirmation and password reset | `08-account-flows.md` |
| T10 | Archive, undo and history rules | `10-archive-rules.md` |
| T11 | Category restrictions and transfers | `11-category-restrictions-transfers.md` |
| T12 | Deleting groups, categories and "Delete all" | `12-deleting.md` |
| T14 | Invitation and members screens | `14-invitation-members-screens.md` |
| T15 | Archive and history screens | `15-archive-history-screens.md` |
| T16 | Mobile account menu | `16-mobile-account-menu.md` |
| T17 | Data model | `17-data-model.md` |
| T18 | Migration, switch and rollback | `18-migration-switch.md` |
| T19 | Lost features to bring back | `19-lost-features.md` |
| T20 | Income changes and open periods | `20-income-changes-open-periods.md` |
| T21 | Savings under the period rule | `21-savings-periods.md` |
| T23 | Who pays whom | `23-who-pays-whom.md` |
| T24 | Permissions as a whole | `24-permissions.md` |

"Brief" is `docs/rebuild-brief.md`, which fixes TanStack Start (line 26) and
Better Auth (line 41).

## Summary

### Verdicts

71 requirements. The retired one in `server-session-auth` is not counted.

| Spec | Keep | Change | Drop | Total |
|---|---|---|---|---|
| app-navigation-shell | 3 | 2 | 1 | 6 |
| client-data-cache | 5 | 0 | 3 | 8 |
| dashboard-income | 2 | 3 | 1 | 6 |
| dashboard-view | 1 | 5 | 1 | 7 |
| groups-view | 2 | 1 | 0 | 3 |
| resource-authorization | 4 | 3 | 0 | 7 |
| route-loading-states | 2 | 2 | 0 | 4 |
| savings-goal-contribution-overrides | 0 | 2 | 0 | 2 |
| savings-goal-management | 3 | 2 | 1 | 6 |
| savings-income-split-allocation | 5 | 0 | 4 | 9 |
| server-session-auth | 1 | 1 | 1 | 3 |
| theme-preference | 4 | 0 | 0 | 4 |
| ui-design-system | 6 | 0 | 0 | 6 |
| **Total** | **38** | **21** | **12** | **71** |

No spec covers expenses, the transfers list, the auth forms, members,
invitations or archive, so this comparison says nothing about them.

### Open questions for Tomas

**Q1. Can the Owner print a Monthly Plan for a month with no records?**
A month without Expenses or Transfers "doesn't open" (T15:33), and the Print
buttons sit on the month page (T15:40). But the Monthly Plan is "the month
before any spending" and covers the Current Period and any past one
(T10:33-34), and the Print button shows on any month, "the current one
included" (T15:40). Recommendation: every month opens; "No records" is only a
label.

**Q2. With a past month selected on the dashboard, which month does Who pays
whom show?** "The dashboard shows the Current Period, and each past Period's
page shows its own figures" (T23:53). The dashboard also has the shared month
selector (T05:22, T15:27). Recommendation: the section follows the selected
month.

**Q3. With a past Open Period selected, what do New Category, Edit and Delete do
on the category card?** Creating and editing apply "from the Current Period on"
and are open to Members (T24:35). The Owner can correct an amount in that month
"with that month selected" (T20:28, T24:37). No ticket or prototype says what
the existing buttons (`D/_widgets/BudgetCategories.tsx:383-393`, `:911`) do
then. Recommendation: a past month offers only the Owner's amount correction.

**Q4. Confirm that the "complete your profile" screen goes.** Today a User
without a profile row is sent to `/complete-profile`
(`app/(app)/layout.tsx:30-32`). The new schema requires a name
(`assets/schema.sql:8`) and the import fills missing ones (T18:49), so that
state cannot occur. No ticket says the screen goes, and the map asks to report a
feature before dropping it (`map.md:18`). Recommendation: drop it.

### Contradictions

1. **T15 against T10** on the Monthly Plan of an empty month. See Q1.
2. **T23 against T05 and T15** on the month Who pays whom shows. See Q2.
3. **T17 and T10 against schema.sql on Income Percentage.**
   - T10:20-21: an Archive keeps "each Member's income, Income Percentage and
     Settlement", and later changes "never alter it".
   - T17:34: "A later fix to the calculation can't change an archived month."
   - `assets/schema.sql:187-206` saves paid amounts and quotas, but no table has
     a column for Income Percentage. A later rounding fix would change the
     percentage in an archived month. Saving it with the Settlement closes the
     gap.

One correction to T04:35 and T18:14, not a contradiction between tickets: on
deployed `main`, Transfers are missing from Remaining Balance and the savings
ceiling, but the category cards do count them
(`git show origin/main:lib/server/services/budget.ts`, lines 39-40 and 77-78).

### For ticket 26 (error and loading)

- Cached data: today 30 s stale time, refetch on remount, window focus and
  reconnect, no polling, one retry (`lib/query-client.ts:5-9`;
  client-data-cache:15, 24, 52).
- After a save, the Group's other screens refresh
  (client-data-cache:124; `app/_data/invalidate.ts:19`).
- No optimistic change, last write wins, and a failed income save keeps the row
  open (dashboard-income:66-68).
- Deployed, an income save that the server refuses closes the panel as if it had
  worked, because `main`'s `app/_data/members.ts` does not throw on
  `{ ok: false }`. `develop` fixes it (`app/_data/members.ts:16`).
- Income saves send one request per changed Member, so some can fail while
  others succeed (`D/_widgets/IncomeOverview.tsx:305-312`).
- Skeleton where the shape is known, spinner where it is not, never "Loading…"
  text (route-loading-states:12, 68; dashboard-view:61;
  ui-design-system:80, 97).
- Whether switching Group shows the fallback again (route-loading-states:31).
- Whether dashboard regions load independently. The spec says so
  (dashboard-view:37), but the code nests categories inside the summary, so
  categories never appear first (`D/page.tsx:64-72`).
- Ticket 19 adds Reload and Retry (T19:28) but leaves the wording and the
  dashboard cards' error state open.

### For ticket 27 (tests)

- Carry the permission checks over as tests. The spec requires a test for each
  (resource-authorization:5), and the rules change with T24.
- Port the calculation tests for Income Split, Income Percentage and quota
  rounding, rewritten for cents. The fixture and file requirements drop
  (savings-income-split-allocation:76, 123).
- Decide how Income Split rounds the monthly total. Today it rounds to the
  nearest cent (`lib/server/services/savings.ts:37-42`). €100 over 3 months
  gives €33.33 and a Projected Date 4 months out
  (`shared/logic/projection.ts:9`), which is the target month, not the month
  before it that T21:27 aims for.
- The "percentage matches money within one cent" test
  (savings-income-split-allocation:98) cannot always pass: see that section.
- Test that sign-out leaves no cached data (client-data-cache:64-67).
- Test that leaving deletes the Member's customised Contributions. The schema's
  cascade never fires, because Former Members stay
  (`assets/schema.sql:64`, `:242`; T06:20).

### For ticket 28 (build order)

- A new Group needs its first Period when it is created, because records need
  one. T17:32 only describes copying the month before, and today's creation
  makes a Group and a Member only (`lib/server/services/group.ts:7-28`).
- The shared components, theme script and app shell are used by every screen, so
  they belong in the first steps (ui-design-system, theme-preference).
- The month selector and the archive notices link to History pages
  (T15:27-28), while the brief builds money screens in step 4 and history in
  step 5 (Brief:165-166).

## app-navigation-shell

| Spec line | Requirement | Verdict | Why | Not covered |
|---|---|---|---|---|
| 15 | Shell renders both layouts with CSS, no first-frame flash | Keep | Keep the behaviour; Tailwind wording drops | Detail |
| 33 | `children` passed as a prop | Drop | Next.js wiring (Brief:26) | - |
| 45 | Active Group comes from the URL; group links hidden without one | Change | Members joins the sidebar (T14:24), History too (T15:20); phone tabs change (T15:21, T16:19-23); switching keeps the section (T19:27). The `?groupId=` shape drops | - |
| 68 | Account menu with name, email, sign-out | Change | On phones the More sheet holds them (T16:20, T15:23) | Detail: desktop shows no name or email today |
| 85 | Switcher lists the User's Groups | Keep | Former Members lose access (T06:24) | - |
| 95 | `/` redirects to Groups or login | Keep | No remembered Group (T19:27) | Detail |

Spec against code. The User sees the code.

- No account menu is mounted. Desktop has only a Sign Out button
  (`app/(app)/_nav/SidebarNav.tsx:96-107`), the layout passes no User
  (`app/(app)/layout.tsx:36-38`), and phones have no sign-out.
- There is no Members item (`app/(app)/_nav/navItems.ts:36-91`).
- The switcher always opens the dashboard
  (`app/(app)/_nav/GroupSwitcher.tsx:98`).

## client-data-cache

| Spec line | Requirement | Verdict | Why | Not covered |
|---|---|---|---|---|
| 15 | Fresh data is served from cache on return (30 s) | Keep | User-visible: instant screens | 26 |
| 24 | Refetch on remount, focus, reconnect; never on a timer | Keep | Other Members' edits appear on return to the tab | 26 |
| 43 | 5-minute stale time for the Group list | Drop | No query uses that key (`lib/query-client.ts:26`) | - |
| 52 | At most one retry | Keep | Sets how fast an error shows | 26 |
| 60 | Sign-out clears all cached data | Keep | Privacy on a shared device (spec line 5) | Detail; test in 27 |
| 74 | Cache only client-owned reads | Drop | Next.js wiring (Brief:26) | - |
| 99 | Hydration boundaries cover their keys | Drop | Next.js wiring (Brief:26) | - |
| 124 | A save refreshes the Group's other views, not other Groups' | Keep | Route revalidation wording drops | 26 |

Spec against code.

- Line 9 says no manual refresh button ships. Four screens have one
  (`D/DashboardClient.tsx:56`, `S/SavingsClient.tsx:40`, plus Expenses and
  Transfers), and T19:28 adds one to Groups. Keep the buttons.
- Nothing calls `queryClient.clear()`. The provider sits in the `(app)` layout
  (`app/(app)/layout.tsx:35`), so the redirect to `/login` probably discards it
  (inferred, not run).

## dashboard-income

| Spec line | Requirement | Verdict | Why | Not covered |
|---|---|---|---|---|
| 7 | Any Member edits any income | Change | Members change their own, the Owner anyone's (T20:33, T24:39) | - |
| 21 | Income is non-negative, checked on client and server | Keep | The database checks it too (T17:43); cents have a ceiling (T17:56) | - |
| 34 | Shares and quotas recomputed, never stored | Change | Figures belong to each Period (T20:17); an Archive saves results (T17:34, T10:20-25) | - |
| 46 | One pencil opens all rows; live share % | Change | A Member gets only their own row (T24:39, T24:61); in a past Open Period only the Owner (T20:28); archived months are read-only (T15:29) | - |
| 66 | Last write wins; no optimistic change; errors keep the row open | Keep | No ticket decides it | 26 |
| 79 | Empty Group shows no editable rows | Drop | A Group always has its Owner (T06:22, T17:42) | - |

Spec against code.

- The failure case holds on `develop`, not deployed. See the ticket 26 list.
- The edit panel says an income change "re-splits every quota, category, and
  savings goal" (`D/_widgets/IncomeOverview.tsx:162-163`). The text needs a
  "from this month on" under T20:21.

## dashboard-view

| Spec line | Requirement | Verdict | Why | Not covered |
|---|---|---|---|---|
| 18 | Five widgets in two columns; no savings widget | Change | Adds Who pays whom (T23:53-55), month selector (T15:27), notice and archived bar (T15:28-29) | Q2 |
| 39 | One server prefetch feeds four widgets | Drop | Next.js and TanStack Query wiring (Brief:26) | - |
| 61 | Skeletons, never "Loading…" text | Keep | No ticket decides it | 26 |
| 73 | Category accordion with per-Member figures | Change | Adds "See expenses" (T19:25); Period's own Members (T20:17, T06:18); "No Members selected" (T11:26); Ending Category (T12:32-34) | - |
| 89 | Category changes refresh widgets; delete is confirmed | Change | Member selection returns (T19:24, T11:22); Ending Category and "Keep category" (T12:32-34); "Show who owes whom" (T23:27-28); errors keep the dialog open (T19:29) | Q3 |
| 105 | Inline Transfer creation | Change | Only giver, receiver or Owner; anyone may receive; capped at the giver's quota (T11:34-36); date can be changed (T05:23); error message (T19:29) | Detail: dialog layout |
| 118 | Recent expenses and quick add | Change | Selected month (T05:22); no future dates (T05:18); Members add only their own (T24:26-27); no Add button in archived months (T15:29) | - |

Spec against code.

- Transfers are created from a Member's row in a category, not from the
  `BudgetTransfers` widget (`D/_widgets/BudgetCategories.tsx:215-222`).
- Today's dialog has no date field and the server stamps today
  (`lib/server/services/transfer.ts:143`). T05:23 needs a new field.
- Today's "To" list leaves out excluded Members
  (`D/_widgets/BudgetCategories.tsx:561-564`); T11:35 allows them. The dialog
  locks "From" to the row, so a receiver must pick themselves as "To".
- The delete dialog says "This action cannot be undone"
  (`D/_widgets/BudgetCategories.tsx:691`), which is wrong for an Ending
  Category.
- Deployed, a new Transfer never changes Remaining Balance (line 116).

## groups-view

| Spec line | Requirement | Verdict | Why | Not covered |
|---|---|---|---|---|
| 12 | Card shows name, role, member count; empty state | Change | Adds Invitation cards (T14:40), Reload and Retry (T19:28) | Detail: count current Members only; the card's income and avatars stay |
| 28 | Create a Group, shown without reload, errors inline | Keep | | Detail: creator starts with income €0; first Period (28) |
| 45 | A card opens the dashboard | Keep | | - |

Spec against code. A new card shows 0 members until a reload
(`app/(app)/groups/GroupsClient.tsx:76`). Do not carry that over.

## resource-authorization

| Spec line | Requirement | Verdict | Why | Not covered |
|---|---|---|---|---|
| 9 | The app checks every request itself | Keep | Same rule (T24:61, T17:44); RLS and Prisma wording drops | - |
| 23 | Group data for Owner or Members only | Change | Former Members lose access (T06:24); the Owner is always a Member (T17:42) | - |
| 37 | Any Member updates incomes | Change | Own only; the Owner anyone's (T24:39-40) | - |
| 51 | Removal authorised from the target's own Group; Owner or self | Keep | Leaving now keeps a Former Member (T06:17), the Owner picks a successor (T06:21), the last Member can't leave (T06:22) | - |
| 70 | Budget resources need membership | Change | Membership still reads; writes are narrower (T24:23-53) | - |
| 84 | Only the Owner deletes a category | Keep | Same (T24:36) | - |
| 98 | Own profile comes from the session | Keep | Email change is new and self only (T08:41) | - |

Spec against code. Category `memberIds` are not checked against the Group
(`lib/server/services/budget.ts:142-148`); the new foreign keys do it
(`assets/schema.sql:138-147`).

## route-loading-states

| Spec line | Requirement | Verdict | Why | Not covered |
|---|---|---|---|---|
| 12 | Every app screen has a skeleton shaped like it | Change | History and month pages are new (T15:33-34); Members changes (T14:29-32) | 26 |
| 31 | Switching Group shows the fallback again | Keep | | 26 |
| 49 | Auth screens show a centred spinner | Change | Invitation link pages are new (T14:38); `/complete-profile` probably goes | Q4, 26 |
| 68 | Skeleton or spinner by whether the shape is known | Keep | | 26 |

Spec against code. Line 15 names `groups/[groupId]/members`; the route is
`/members` (`app/(app)/members/loading.tsx`). The fallback on a Group switch was
not tested.

## savings-goal-contribution-overrides

| Spec line | Requirement | Verdict | Why | Not covered |
|---|---|---|---|---|
| 5 | Save only customised amounts | Change | Still only customised ones are stored (T17:60), but a Member saves only their own (T24:44) | - |
| 29 | Reset deletes the stored override; undo restores it | Change | A Member resets only their own, the Owner anyone's (T24:44) | Detail: button label for Members |

Spec against code. They match, but the behaviour breaks under T24. A save today
starts from every existing override (`app/_data/useContributionSession.ts:76`)
and writes each one again (`lib/contribution-diff.ts:31-35`), other Members'
included. The new app must send only rows the User changed and may change.

The "Non-Regression Constraints" (lines 56-60) are not requirements. They froze
code during one fix and drop.

## savings-goal-management

| Spec line | Requirement | Verdict | Why | Not covered |
|---|---|---|---|---|
| 9 | Delete removes only the goal and its Contributions | Keep | Same (T12:24; `assets/schema.sql:241`) | - |
| 25 | Delete asks first | Keep | Same (T12:27) | - |
| 53 | One row menu for Edit and Delete | Change | Only the Owner sees Delete (T24:43, T24:61). The edit form refuses months before next month (T21:33-34) | Detail: the date picker has no minimum today (`app/_ui/DatePicker.tsx:132`) |
| 69 | Adjust edits allocations inside the card | Change | Own row only (T24:44); one ceiling across all goals, from the Current Period (T21:19-21) | Detail: warning stays inside Adjust |
| 85 | One save path (`saveSession`) | Drop | Names old functions; overrides spec keeps the behaviour (Brief:26) | - |
| 101 | Edit dialog has no allocation inputs; the two never both active | Keep | | Detail |

Spec against code.

- Opening Edit does not end an open Adjust (line 111). Each has its own state
  (`S/_components/InlineAllocationEditor.tsx:225`), so Adjust is still open when
  the dialog closes.
- Today each goal is compared with the ceiling alone
  (`app/_data/useContributionSession.ts:272-276`). The warning text speaks of a
  "shared balance" (`S/_components/InlineAllocationEditor.tsx:83-86`), which no
  longer describes the ceiling in T21:19-21.

## savings-income-split-allocation

| Spec line | Requirement | Verdict | Why | Not covered |
|---|---|---|---|---|
| 5 | One shared months-remaining calculation | Keep | Counts from Madrid's Current Period (T21:25, T21:28) | - |
| 15 | Ceiling-warning comparison must not change | Drop | It now sums all goals (T21:20) | - |
| 34 | Leave out current and target months | Keep | Same (T21:25); no full months means one lump sum (T21:32); late goals keep asking (T21:34) | - |
| 59 | Status and forecast use the same count | Keep | Matches "On Track" (T21:27) | - |
| 76 | Old test fixture asserts 150/100 | Drop | Old test file | 27 |
| 90 | Percentage and money come from one value | Keep | No ticket covers rounding | Detail; 27 |
| 107 | Category rounding unchanged by that fix | Drop | One-off guard on an old file. The quota rounding itself carries over (`lib/server/services/calculation.ts:86-98`) | Detail |
| 123 | A named test for the invariant | Drop | Old test file | 27 |
| 136 | Weight is `percentage / 100` | Keep | Matches code (`lib/server/services/savings.ts:58`) | Detail |

Spec against code. Neither difference is visible as a wrong status.

- Line 68 says an on-pace goal has `varianceMonths` 0. With equal inputs the
  code gives -1 (`lib/server/services/savings.ts:305-307`). Both show "On Track"
  (`S/_components/SavingsGoalList.tsx:33`).
- Line 98 promises a one-cent tolerance. All leftover cents go to one Member
  (`lib/server/services/savings.ts:70-81`), so five Members at 20% of €1,000.04
  give the first €200.04 against an exact €200.008.

## server-session-auth

| Spec line | Requirement | Verdict | Why | Not covered |
|---|---|---|---|---|
| 9 | Middleware refreshes the Supabase session; static files skipped | Drop | Better Auth replaces it (Brief:41). Logins last 30 days and renew with use (T08:36); static files stay public | - |
| 33 | Protected screens need a verified session | Change | Also a confirmed email (T08:26); invitation link pages are public (T07:30, T07:32) | - |
| 57 | Sign-out ends the session on the server | Keep | | - |
| 66 | Retired: dual auth during the Next.js migration | Drop | Already retired; not counted | - |

Spec against code. `middleware.ts` is now `proxy.ts`. Behaviour matches
(`proxy.ts:8-45`).

## theme-preference

| Spec line | Requirement | Verdict | Why | Not covered |
|---|---|---|---|---|
| 12 | Toggle sets `.dark` on `<html>` | Keep | Phones get it in the More sheet (T16:20, T15:23) | - |
| 27 | No flash of the wrong theme | Keep | Next.js wording drops | Detail |
| 45 | Stored in `localStorage` under `theme` | Keep | The domain stays (T08:46), so stored choices survive the switch | Detail: key name |
| 61 | OS setting only as a fallback | Keep | | Detail |

Spec against code. Until a User uses the toggle, the app reads the OS setting on
every load, not only the first (`app/_theme/theme-script.ts:12-14`).

## ui-design-system

The map says to keep the current look (`map.md:19`), and a new design system is
out of scope (`map.md:61`).

| Spec line | Requirement | Verdict | Why | Not covered |
|---|---|---|---|---|
| 12 | One set of shared components with today's props | Keep | Paths change | Detail |
| 31 | Money-colour variants on Button and Badge | Keep | Keep what the code has, below | Detail |
| 46 | Money visuals without a chart library | Keep | | Detail |
| 63 | Dialogs centred on desktop, bottom sheet on phones | Keep | Same (T14:34) | - |
| 80 | Spinner with three sizes and a "Loading" label | Keep | | Detail |
| 97 | Spinner for unknown shape, Skeleton for known | Keep | | 26 |

Spec against code.

- `Button` has no `category` variant; its variants are `balance`, `income`,
  `expense`, `transfer`, `cta`, `outline`, `ghost` (`app/_ui/Button.tsx:3-10`).
  `Badge` calls the prop `tone` (`app/_ui/Badge.tsx:15`).
- `BudgetTransfers` renders no badge (`D/_widgets/BudgetTransfers.tsx`), so the
  scenario at line 41 does not exist.
- `DatePicker` also uses `useIsMobile()` (`app/_ui/DatePicker.tsx:148`).
- Some screens use raw `<button>` elements
  (`D/_widgets/BudgetCategories.tsx:215`, `:317`, `:379`).
