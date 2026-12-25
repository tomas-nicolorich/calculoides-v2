# Dashboard with incomes and months

Type: build
Status: resolved
Blocked by: 46

Build step 4. Spec: "Loading and saving" and "Screens" in [the spec](../spec.md). Details: [Income changes and open periods](20-income-changes-open-periods.md), [Archive and history screens](15-archive-history-screens.md) point 5, [Error and loading behaviour](26-error-loading.md).

## What to build

A Member opens a Group's dashboard for any month, sees incomes and Remaining Balance, and changes their own income. This ticket also sets the loading and saving behaviour that every later screen reuses.

## Acceptance criteria

**Dashboard**

- [x] It shows total income, each Member's Income Percentage and the Remaining Balance in total and per Member, using that month's own Members and incomes.
- [x] The month selector sits beside the title, with arrows and a menu of all months. It opens on the current month and stops there. The link "See all months" comes with History.
- [x] A Member edits only their own income; the Owner edits anyone's and saves several at once, all or none. The change applies to the whole current month and later ones, and the text says so.
- [x] Past months show no income editing yet. The permissions test covers the income rows.

**Shared loading and saving**

- [x] Each section loads on its own with a skeleton. If it fails, it retries once and then shows a message with Retry, while the others keep working.
- [x] Data is fresh for 30 seconds, then reloads in the background when a screen opens, the window regains focus or the connection returns. If that fails, the old figures stay under "Couldn't refresh. These figures may be out of date."
- [x] Switching Group or month never shows one's figures under the other's name.
- [x] Nothing looks saved before the server confirms. While saving, the button shows "Saving…" and can't be pressed twice.
- [x] A failed save keeps the form open with the input. A lost connection says "We couldn't confirm that this was saved. Try again."
- [x] A successful save refreshes all of that Group's data.
- [x] The dashboard has a Reload button.

## Comments

### For Tomas to review in 55 (2026-12-25)

**Choices that fill gaps**

- The income editor opens inside the Income Overview card. It says "A change applies to the whole of December 2026 and to every month after it. Earlier months keep their incomes." Confirm with nothing changed just closes it.
- The Owner can also change the income of a Member who left this month, because this month still counts them.
- A save that the month refuses says "December was archived, so it can't change." or "This Group has no December 2026, so this wasn't saved."
- A form left open until its month ends saves nothing and says "December has ended, so this wasn't saved." The dashboard behind moves to the new month, and the form stays with what you typed. New and edited categories do the same.
- Read-only rows in the editor show formatted amounts.
- The address leaves the current month out, so a bookmark without a month follows the calendar.
- An archived month already shows "This month is archived, so nothing in it can change."
- The right column of the dashboard stays empty until 48.

To try it, run `bun run db:seed`, log in as Ada and open "Example flat".

### For later tickets (2026-12-25)

**Server**

- Read with `readAsMember` and write with `writeAsMember` (`server/month-access.ts`). Call `may()` inside `write` and return `{ outcome: 'refused', role }` if it says no.
- `readMonth` (`periods/read.ts`) reads any month, archived ones too, with its Members' names. 48 adds the category names, icons and flags there.
- Add each new action to the permissions table (`test/permissions.ts`); rows for months go in `test/month-rows.ts`.

**Screens**

- Sections go in `DataCard` (`screens/ui/data-card.tsx`): skeleton, Retry and the stale message.
- Saves go through `useSave` (`screens/use-save.ts`), with `explain` built on `monthRefusal` (`screens/month/month-refusal.ts`). `dashboard/use-income-save.ts` is the example.
- Month-scoped queries go in `screens/month/queries.ts`, under `monthKey`. A saved change then reloads them.
- A month screen uses `useMonth` and `MonthSelector`, shows `ArchivedNotice`, keys its content by Group and month, and adds `validateSearch: validateMonthSearch` to its route. Links between month screens pass `search={keepMonth}`.
- A form that changes things "from the current month on" sends the month it opened in, and its server function answers `ended` from inside the write once that month is over (`ifEnded` in `server/month-access.ts`). So the dashboard keys its content by the month in the address (`named` from `useMonth`), which stays the same when the calendar month turns.
- Sidebar rows are in `screens/shell/group-rows.tsx`.
