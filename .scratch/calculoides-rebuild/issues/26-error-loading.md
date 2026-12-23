# Error and loading behaviour

Type: grilling
Label: wayfinder:grilling
Status: resolved

## Question

What does the app show while data loads, when a load or save fails, when a list is empty, and when cached data is out of date?

Settle one shared rule for all screens in TanStack Start. Include whether a change shows before the server confirms it, how other screens refresh after a save, and what happens when a save is refused because someone else changed or archived the month. [Lost features to bring back](19-lost-features.md) already settles the Reload and Retry buttons, and the dialogs that stay open with an error.

[Old feature specs](25-old-feature-specs.md) left these to decide here:

- **Cached data:** the old app treats data as fresh for 30 seconds, then reloads it when a screen opens, the window regains focus or the connection returns. It never polls, and retries a failed load once.
- **After a save,** the Group's other screens refresh.
- **Two people editing an income:** the last save wins, nothing shows before the server confirms, and an error keeps the row open.
- **Saving several incomes** sends one request per Member, so some can fail while others succeed.
- **Loading:** a skeleton where the screen's shape is known, a spinner where it isn't, and never "Loading…" text. Decide whether switching Group shows it again, and whether each dashboard section loads on its own.
- **Dashboard cards** have no agreed error state.

## Answer

One rule covers every screen: show what the app already has, refresh it in the background, and never show a change before the server confirms it. Decided with Tomas on 2026-12-23. The terms are in [the glossary](../../../GLOSSARY.md).

**Loading and refreshing**

1. **First load:** a skeleton where the screen's shape is known, a spinner elsewhere, and never "Loading…" text. Each dashboard section loads on its own.
2. **Switching Group or month** shows the skeleton again unless the app has a copy of that Group and month. One Group's figures never appear under another's name.
3. **Out-of-date data:** data counts as fresh for 30 seconds, on Groups too. After that, the app reloads it when a screen opens, the window regains focus or the connection returns. The copy it has stays on screen meanwhile, so nobody waits, and nothing signals the refresh. The Reload button spins only when pressed. There is no polling.
4. **Unused copies** are kept for 30 minutes.

**Failed loads**

5. The app retries once. Then the failed section, dashboard cards included, shows a short message and a Retry button, and the rest of the screen keeps working.
6. If older data is on screen, it stays, with a notice above it: "Couldn't refresh. These figures may be out of date."

**Saving**

7. **While saving,** the button shows "Saving…" and can't be pressed twice. On success, the dialog closes and all of that Group's data refreshes. On failure, it stays open with the error and what the User typed.
8. **No automatic retries.** If the connection drops during a save, the dialog says "We couldn't confirm that this was saved. Try again." Each new record gets its ID when the dialog opens, so trying again can't create it twice.
9. **Several incomes or Contributions** edited together go in one request that saves all or none.
10. **Success messages** appear only when the result isn't visible, such as "Invitation sent" or "Password changed", plus the message with "Undo" [after archiving](15-archive-history-screens.md).

**When someone else changed something**

11. **Refused saves:** if the month was archived, the record was deleted or the User's permission changed, the dialog stays open and says why, for example "December was archived, so it can't change." The data behind it refreshes, and Save is disabled. What the User typed can still be copied.
12. **Two people editing the same thing:** the last save wins, without a warning, for everything that can be edited.
13. **Archiving** goes through even if the month changed after the dialog opened. It uses the data at the moment the Owner confirms, so the Settlements can differ from the ones in the dialog.

**Lost access and empty lists**

14. **An expired login** leads to the login page, then back to the same screen. Anything typed in an open dialog is lost.
15. **A Group the User can't open,** deleted or not theirs, shows "This Group doesn't exist or you no longer have access", with a button to Groups.
16. **An empty list** says what is missing and offers the button that adds the first item, if the User is allowed to use it. If filters hide everything, it says "Nothing matches these filters", with a "Clear filters" button.

**Rejected:** refusing a save because someone else changed the same thing first, because every form would need a version check; refusing an Archive because the month changed while its dialog was open, which Tomas found too much.

**What the old code does:** `lib/query-client.ts` keeps Groups fresh for 5 minutes and everything else for 30 seconds, and discards unused copies after 5 minutes. Saving several incomes sends one request per Member.
