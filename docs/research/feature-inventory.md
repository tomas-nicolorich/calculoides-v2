# Feature inventory of the old Calculoides app

Researched 2026-12-22 for the ticket "Feature inventory". All findings come from
reading code and git history. The app was not run.

## Short answer

- **The Next.js port lost features the brief does not list.** The main one is
  choosing which members a category applies to (the Member Subset).
- **`CategoryExpenseList` is lost, but the port did not lose it.** The redesign
  of 2026-05-28 removed it, together with the invitation, archive and ownership
  screens, before the port.
- **If the rebuild takes only the brief's seven items plus what works today, it
  drops** the Member Subset selection, the expense list inside a category, the
  member list with join date and income, and a few navigation and error-handling
  behaviours (see section 3).
- **The code that is probably live is worse than the code in the checkout.** On
  `main`, transfers never change balances, and editing a category deletes its
  transfers. The fixes are on `develop` only.
- **Of the 13 specs**, 5 match the code, 6 mostly match, and 2 do not
  (`app-navigation-shell`, `client-data-cache`).

## Baseline: which code was read

Paths without a commit prefix are relative to `/home/tomas/Work/calculoides`.

| State | Commit | Contains |
| --- | --- | --- |
| `main` = `origin/main` | `8d1cf05` | Release 0.4.0 (`242dd27`) plus 4 commits |
| `develop` = `origin/develop` | `2e3dcf8` | `main` plus 6 commits, including the first audit's fixes |
| Working tree | uncommitted on `develop` | The second audit's fixes and the second audit document |

Line numbers refer to the **working tree**. Deleted files are cited as
`commit:path`. `dac7bce` is the last Vite release (0.3.0). `b1f4a7e` is the
commit that deleted `frontend/` and `api/`.

The uncommitted changes are not mine. They matter because the second audit's
fixes exist nowhere else.

**Inferred, not confirmed:** production deploys from `main`. The repo does not
record Vercel's production branch.

If it does, production has these faults that `develop` fixes
(`docs/audit-2026-11-12.md:11-30`):

- Transfers never match in the dashboard and savings calculations
  (`git diff origin/main..HEAD -- lib/server/services/summary.ts`).
- Saving any category deletes all its member links
  (`origin/main:lib/server/services/budget.ts`, `updateCategory`), and the
  cascade on `prisma/schema.prisma` `Transfer` then deletes its transfers.

The data migration should expect both: transfers that exist but never counted,
and transfers that are already gone.

## 1. What a user can do today

"Both" means desktop and mobile. The sidebar shows from the `md` breakpoint up.
Below it, a top bar and a tab bar replace it (`app/(app)/AppShell.tsx:36-45`).

### Signed out

| Screen | Features | Where |
| --- | --- | --- |
| `/login` | Sign in, show or hide password, go to sign-up and password reset, toggle theme | `app/(auth)/login/LoginForm.tsx:95-133`, `login/page.tsx:20` |
| `/signup` | Create account with name, email, password and confirmation; "Check your email" screen; toggle theme | `signup/SignupForm.tsx:48-165` |
| `/forgot-password` | Request a reset link; toggle theme | `forgot-password/ForgotPasswordForm.tsx:42-63` |
| `/reset-password` | Set a new password (6 characters or more); "Link Expired" screen. No theme toggle | `reset-password/ResetPasswordForm.tsx:31-57` |
| `/complete-profile` | Set a display name when the account has no profile row. No theme toggle | `complete-profile/CompleteProfileForm.tsx` |

`/` redirects to `/groups` or `/login` (`app/page.tsx:12-22`).

### Navigation

| Feature | Device | Where |
| --- | --- | --- |
| Dashboard, Expenses, Transfers, Savings, Groups links. The group links show only when the URL names a group | Both | `app/(app)/_nav/navItems.ts:36-91`, `NavItemLink.tsx:28`, `MobileTabBar.tsx:26` |
| Switch group (always opens that group's dashboard) | Both | `_nav/GroupSwitcher.tsx:96-104` |
| Open Profile | **Desktop only** | `_nav/navItems.ts:82-90`, `MobileTabBar.tsx:18` |
| Sign out | **Desktop only** | `_nav/SidebarNav.tsx:96-107` |
| Theme toggle while signed in | **Desktop only** | `_nav/SidebarNav.tsx:77` |
| Collapse the sidebar (remembered) | Desktop | `_nav/SidebarNav.tsx:79-94` |

`_nav/AccountMenu.tsx` offers name, email and sign-out, but only its test
imports it.

### Groups (`/groups`), both

- List groups with role, member count, group income and avatars. A card opens
  the dashboard (`app/(app)/groups/GroupsClient.tsx:40-174`).
- Create a group by name; the creator becomes owner and member with income 0
  (`lib/actions/group.ts:70-85`, `lib/server/services/group.ts:7-28`). The new
  card shows 0 members until a reload (`GroupsClient.tsx:74-77`).

### Dashboard (`/dashboard/[groupId]`)

All in `app/(app)/dashboard/[groupId]/`.

- Reload button, member avatars (`DashboardClient.tsx:29-82`).
- Add an expense: header button on desktop, floating button on mobile
  (`_components/QuickAddExpense.tsx:51-68`).
- View total income and each member's share. **Any member** edits **every**
  member's income (`_widgets/IncomeOverview.tsx:225-373`,
  `lib/server/services/group.ts:134-161`).
- Remaining balance, total and per member (`_widgets/RemainingBalance.tsx:18-91`).
- Latest 5 expenses and latest 5 transfers, each with "View All"
  (`_widgets/RecentExpenses.tsx:23-112`, `BudgetTransfers.tsx:98-155`).
- Budget categories (`_widgets/BudgetCategories.tsx`):
  - list by budget, with a "% spent" meter (`:849-954`);
  - expand a category to see each member's percentage, quota, spent and left
    (`:301-350`);
  - create with name, monthly budget and icon (`:59-137`, `:909-912`);
  - edit, by any member (`:379-387`);
  - delete with confirmation, owner only (`:388-398`,
    `lib/actions/category.ts:105-129`);
  - transfer budget from a member's row to another member
    (`_widgets/BudgetCategories.tsx:214-222`, `:720-818`). Any member can
    transfer on anyone's behalf (`lib/actions/transfer.ts:46-73`;
    `lib/server/services/transfer.ts:125-129` checks only membership).

### Expenses (`/expenses/[groupId]`)

`app/(app)/expenses/[groupId]/ExpensesClient.tsx`.

- Reload; filter by member, category, from and to date (`:119-178`, `:606-686`).
- Count and total of the current page; 25 per page (`:60`, `:277`, `:453-458`).
- Add an expense: description, amount, date, category, payer
  (`_components/ExpenseForm.tsx:206-351`).
- Edit and delete: row menu on desktop (`ExpensesClient.tsx:868-924`); on
  mobile, tap the row and delete from the edit dialog
  (`ExpensesClient.tsx:807-865`, `:1029-1035`).
- "Delete All", confirmed by typing `DELETE` (`ExpensesClient.tsx:1042-1102`).
  Any member can, and it deletes archived expenses too
  (`lib/server/services/expense.ts:225-236`,
  `lib/actions/expense.ts:151-170`).
- The list hides archived expenses.

### Transfers (`/transfers/[groupId]`)

`app/(app)/transfers/[groupId]/TransfersClient.tsx`.

- Reload; filter by member and category (no dates) (`:161-211`); 25 per page.
- Delete one: row menu on desktop (`:692-741`); on mobile, tap the row for a
  details dialog with Delete (`:635-689`, `:745-807`). Desktop has no details
  view.
- "Delete All" with a plain confirmation (`:850-887`).
- Transfers are created on the dashboard only.

### Savings (`/savings/[groupId]`), both

`app/(app)/savings/[groupId]/`.

- Reload; load error with Retry (`SavingsClient.tsx:53-66`).
- Create and edit a goal: name, icon, target, saved so far, target month
  (`_components/SavingsGoalForm.tsx:72-248`).
- Each goal shows status (On Track, Delayed, Never), progress, target date and
  projected completion (`_components/SavingsGoalList.tsx:67-71`, `:135-158`).
- Delete a goal with confirmation (`SavingsGoalList.tsx:240-277`).
- See the monthly allocation per member; "Adjust" any member's contribution,
  with an over-balance warning and a live projected date; "Reset to Income
  Split", undo the reset, save or cancel
  (`_components/InlineAllocationEditor.tsx:222-360`,
  `app/_data/useContributionSession.ts`).

### Profile (`/profile`, desktop navigation only)

Change display name; change password after re-entering the current one
(`app/(app)/profile/`, `SecurityForm.tsx:55-104`). No email change.

### Reachable only by typing the URL

`/members`: pick a group, see member names, leave, or (owner) remove a member,
with no confirmation step (`app/(app)/members/MembersClient.tsx:40-114`). The
only link to it is on the page itself (`:50`). When the owner leaves, ownership
passes to the longest-standing member (`lib/server/services/group.ts:181-216`).

### Server code with no screen

A search of `app/` found no caller for `archive`, `undoArchive`,
`transferOwnership`, `invitationCreate`, `respondInvite` or `read`
(`lib/actions/group.ts`). Archive creates settlements per member and can be
undone for 10 seconds, owner only (`lib/server/services/archive.ts:5-152`).
Invitation emails link to `/invite/<token>`
(`lib/server/services/invitation.ts:74`), which has no route.

### Permissions differ from the glossary

`shared/CONTEXT.md:23-25` gives the Owner the right to move money between any
members and to change contributions. The code lets **any member** transfer for
anyone (`lib/server/services/transfer.ts:125-129`), change anyone's savings contribution
(`lib/server/services/savings.ts:336-384`) and change anyone's income. The
rebuild has to choose which rule to keep.

## 2. What users could do before and can't now

### 2a. Lost in the Next.js port (present in `dac7bce`)

| Feature | Old code | Today |
| --- | --- | --- |
| **Choose which members a category applies to** ("Assign to Members (Optional)"; none selected means everyone), on create and edit | `dac7bce:frontend/src/widgets/dashboard/ui/BudgetCategories.tsx:98-129`, `:370-433`, `:724-738` | The port scoped it out (`_widgets/BudgetCategories.tsx:54-58`). Create and update never send `memberIds`. The only way to get a restricted category now is the first-transfer bug |
| **Sign out, open Profile and toggle theme on mobile** | `dac7bce:frontend/src/widgets/navigation/ui/MobileTopBar.tsx:21`, `.../ui/AccountMenu.tsx:16-91` | Desktop only |
| Remember the last group, so group links stay available on Groups and Profile | `dac7bce:frontend/src/app/providers/ActiveGroupContext.tsx:10-35` | Group links disappear on those pages |
| Switching group keeps the current section (Expenses stays Expenses) | `dac7bce:frontend/src/widgets/navigation/ui/GroupSwitcher.tsx:51-53` | Always opens the dashboard |
| Reload button and load-error Retry on Groups | `dac7bce:frontend/src/pages/groups/ui/GroupsPage.tsx:45`, `:59` | Neither |
| Retry when the dashboard fails to load | `dac7bce:frontend/src/pages/dashboard/ui/DashboardPage.tsx:103-115`, `:374` | Widgets show a message with no Retry |
| Error messages when creating, editing or deleting a category, or creating a transfer, fails | `dac7bce:.../BudgetCategories.tsx:130`; `DashboardPage.tsx:289-298` | Silent. Create and edit leave the dialog open; delete and transfer close as if they worked |

The group switcher also showed member counts and three groups plus "Show More".
It now lists every group by name.

### 2b. Lost before the port (redesign of 2026-05-28)

`e66de67` switched the router from `pages/DashboardPage` and `SettingsPage` to
new pages. `d435deb` (2026-06-04) deleted the unrouted files. The last Vite
release had none of these, and the first tag (`v0.1.0`, 2026-06-14) is later
than the deletion, so they were probably never in a tagged release (inferred).

| Feature | Code (`d435deb^:frontend/src/...`) |
| --- | --- |
| **Expense list inside a category**: description, payer, amount, date | `features/budget/CategoryExpenseList.tsx`, shown from `pages/DashboardPage.tsx:214` |
| Invite by email; see, accept and decline invitations | `features/members/InviteMemberForm.tsx`, `InvitationList.tsx` |
| Archive a chosen month, with a 10-second undo; transfer ownership (owner-only "admin" tab) | `features/admin/AdminPanel.tsx` |
| Member list with join date and monthly income | `features/members/MemberList.tsx` |

The current substitute for the expense list is the Expenses page's category
filter. A category row now expands to member balances, not expenses.

## 3. Dropped if the rebuild takes only the seven items plus today's features

The list is not empty.

1. **Member Subset selection** (lost in the port). The brief's data migration
   section expects "deliberate" category restrictions to exist, but no listed
   feature creates or edits one. This one needs a decision.
2. **Expense list inside a category** (lost in the redesign).
3. Member list details: join date and income beside each member (lost in the
   redesign). Income still shows on the dashboard; join date shows nowhere.
4. Remembering the last group, and keeping the section when switching group
   (lost in the port).
5. Reload and Retry on Groups, and Retry on the dashboard (lost in the port).
6. Category and transfer error messages (lost in the port). The brief covers
   only failed category saves.

Already covered by the brief: invitations (1), archive and undo (2), ownership
transfer (4), mobile sign-out, profile and theme (6).

No other server capability lacks both a screen and a brief item.

## 4. Open audit items by area

"1-#3" is item 3 of `docs/audit-2026-11-12.md`; "2-#3" is item 3 of
`docs/audit-2026-11-12-second-pass.md`.

| Area | Items |
| --- | --- |
| Sign-up, login, reset | 2-#2 email confirmation probably loses its code; 2-#3 reset works only in the requesting browser; 2-#4 signup name dropped; 2-#5 copy, password length, theme and brand gaps; 2-#15 three `getUser()` calls per navigation |
| Navigation | 1-#2 no `/members` entry; 2-#1 no mobile sign-out, profile or theme |
| Groups, members, invitations | 1-#1 no UI for invitations and ownership; 1-#10 handover outside the transaction, invite link defaults to localhost, `respondInvite` overwrite and email case |
| Archive | 1-#1 no UI; 1-#4 two period definitions |
| Dashboard and income | 1-#4; 1-#10 recent-transfer fields and dates, "Unknown" payer; 2-#17 one request per edited income, so a partial failure is possible |
| Categories | 1-#3 first transfer restricts the category; 1-#6 and 2-#20 failed saves ignored; 1-#10 `memberIds` not checked against the group, "Category not found." returns 500 |
| Expenses | 1-#5 "Delete All" erases archived records; 1-#10 `limit` and `offset` unvalidated; 2-#6 total is the page only; 2-#7 "Delete All" disabled on an empty filtered page; 2-#9 mobile row ignores Space; 2-#16 list-only prefetch |
| Transfers | 1-#3; 1-#4 list shows archived; 1-#5; 2-#8 no typed confirmation; 2-#9; 2-#10 blank subtitle while loading; 2-#16; 2-#21 prefetched dates |
| Savings | 1-#4; 2-#11 target month one month early west of UTC; 2-#12 error and empty state together |
| Data model and server | 1-#10 `getAuthenticatedUserId` is public; 2-#13 no secondary indexes; 2-#14 duplicated RLS SQL |
| Tooling and cleanup | 1-#7 database URL names; 1-#8 missing e2e folder; 1-#9, 2-#18, 2-#19, 2-#22 duplication and stale files; 1-#11 comments cite deleted paths |

Found during this pass and in neither audit:

- `/members` removes a member without confirmation.
- The permission differences listed in section 1.

## 5. The 13 specs in `openspec/specs/`

| Spec | Matches? | Main mismatches |
| --- | --- | --- |
| `app-navigation-shell` | **No** | Requires an account menu with name, email and sign-out: it exists but is not mounted, and `app/(app)/layout.tsx:36-39` passes only groups. Expects a Members nav item; there is none. Mobile has no sign-out. The rest (CSS breakpoints, group from URL, switcher, root redirect) matches |
| `client-data-cache` | **No** | Says no manual refresh control ships; four pages have `ReloadButton`. Requires clearing the cache on sign-out; nothing calls `clear()` (the provider probably unmounts on the redirect, inferred). Says server-read data has no query key; the dashboard and list pages hydrate query keys. `revalidatePath` covers only `/dashboard`, and income changes call none. The 5-minute rule targets a groups query nothing runs. Cites deleted `useProfileForm` and `AuthProvider` |
| `dashboard-income` | Mostly | Names `refreshSummary()`, replaced by query invalidation. Behaviour matches |
| `dashboard-view` | Mostly | Says `BudgetTransfers` creates transfers; creation is in the category rows |
| `groups-view` | Yes | A new card shows 0 members until reload |
| `resource-authorization` | Yes, with one gap | Category `memberIds` are not checked against the category's group (1-#10). Text refers to deleted `api/` handlers |
| `route-loading-states` | Mostly | Names `groups/[groupId]/members`; the route is `/members`. The fallback on a `groupId` change was not tested |
| `savings-goal-contribution-overrides` | Yes | Behaviour matches (`lib/contribution-diff.ts`); the three call sites and HTTP handler it describes are gone |
| `savings-goal-management` | Mostly | Uses the old `savingsGoalApi` name. Opening the edit dialog does not cancel an open "Adjust" (read from code) |
| `savings-income-split-allocation` | Mostly | Behaviour matches (`shared/logic/projection.ts:18-24`, `lib/server/services/savings.ts:58`); every path cites `api/_src/`, `frontend/` or `api/_tests/` |
| `server-session-auth` | Yes | `middleware.ts` is now `proxy.ts` |
| `theme-preference` | Yes | None |
| `ui-design-system` | Mostly | Calls `ResponsiveDialog` the one `useIsMobile()` consumer; `app/_ui/DatePicker.tsx:148` also uses it. Several components use raw `<button>` elements |

No spec covers auth screens, expenses, transfers, categories beyond the
dashboard view, members, invitations or archive.

## Where this contradicts the brief

- "Restores the features the Next.js port lost": the invitation, archive and
  ownership screens were removed by the earlier redesign, not by the port. The
  paths the brief gives exist only at `d435deb^` or earlier, not at the last Vite
  release.
- The port did lose the Member Subset selection, which the brief omits.
- Brief item 6 says the theme toggle exists only in the desktop sidebar. The
  login, sign-up and forgot-password screens have one on every device.
- "Keeps today's features": what production does probably differs from the
  checkout (see Baseline).
- "Today undo works for 10 seconds": that is a server rule. No screen offers
  archive or undo today.

## Not verified

- Nothing was run: no app, tests, build, email flow or database.
- Which branch Vercel deploys, and whether pre-redesign screens were ever
  deployed.
- Whether real data already contains restricted categories or lost transfers.
- Sign-out cache clearing, loading fallbacks on group change, and Row Level
  Security.
- The old-versus-new comparison covered routes, screens, user-facing text and
  event handling. It could miss a small behaviour that has no visible text.
