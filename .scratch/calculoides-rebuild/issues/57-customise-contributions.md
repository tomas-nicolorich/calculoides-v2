# Customise Contributions

Type: build
Status: resolved
Blocked by: 56

Build step 5. Details: [Savings under the period rule](21-savings-periods.md) points 1 to 3, [Old feature specs](25-old-feature-specs.md), [What happens when a member leaves](06-member-leaves.md) point 4.

## What to build

A Member saves more or less than Income Split suggests and sees what that does to the goal before saving.

## Acceptance criteria

- [x] "Adjust" edits Contributions inside the goal's card and updates the Projected Date while typing. Save and Cancel end it.
- [x] Members change only their own Contribution, and the Owner anyone's. The permissions test covers this.
- [x] A save sends only the rows the User changed, saves all or none, and leaves other Members' customised amounts alone.
- [x] "Reset to Income Split" returns to the calculated amount, and can be undone before saving.
- [x] A warning appears when a Member's Contributions to all goals together exceed their Remaining Balance for the current month. It never blocks saving.
- [x] The ceiling uses the current month whichever month is selected elsewhere, and matches the dashboard's figure.
- [x] When someone leaves, customised Contributions of the others stay and the rest are recalculated.
- [x] Opening Edit ends an open Adjust.
- [x] Browser journey 4 creates a goal and customises a Contribution.

## Comments

### For Tomas to review in 58 (2026-12-25)

**Choices that fill gaps**

- Screen words follow the glossary where the old app differed: "Editing a Member’s Contribution recalculates the Projected Date.", "Projected Date: …" under the rows, "Customised Contribution" on the dot (was "Custom allocation"), and "Contribution for {name}" on a field.
- As in the old app, the line under the rows follows what is typed, while the card's Projected Date box and badge show what is saved.
- "Over Balance" shows on a row inside and outside Adjust. The old-feature report kept it inside Adjust only. It reads: "What this Member saves across all Savings Goals is more than their Remaining Balance for {Month}. You can still save."
- A Member whose Remaining Balance is below zero shows "Over Balance" on every card, even beside a Contribution of €0.
- Several goals can be in Adjust at once. Each warning counts the other goals as they are saved.
- Opening Edit on a goal ends the Adjust of that goal, and drops what was typed there. The Adjust of other goals stays. Edit can't be picked while that goal's Adjust is saving; Delete can, because it leaves the card as it is.
- A customised amount stays customised until it is reset, even when typed back to what Income Split gives. A row that follows Income Split and is typed back to its amount isn't saved.
- Data that is loaded again during Adjust moves the rows the User didn't change. A row counts as changed when it asks for something other than what was stored when they changed it, so a row typed back, and a Reset on a row with nothing to reset, follow the new data. A changed row wins (last save wins).
- Reset to Income Split resets only the rows the User may change. Undo Reset also drops what was typed since.
- A goal that is reached or deleted while someone adjusts it ends Adjust for good, and the page says the Contributions weren't saved, with a Dismiss button, once for each goal. It says so even if nothing was typed. After a save whose answer was lost, a reached goal keeps Adjust until Cancel, because nothing is known to be unsaved. The User's own save or Delete says nothing.
- When the month turns, the cards and drafts stay, under the old month's name, until the new month has loaded. Then the figures and the ceiling follow it.

To try it, run `bun run db:seed`, log in as Ada, open Savings in Example flat and press Adjust. Typing 5000 as Ada's Contribution shows the warning.

### For later tickets (2026-12-25)

- `saveContributions` in `src/server/savings.ts` customises and resets (`amountCents: null`) rows of one goal, all or none. The actions are `change-own-contribution` and `change-others-contribution`.
- `areCurrentMembers` in `src/permissions/change-group.ts` says whether Members are current.
- `RowAmountInput` in `src/screens/ui/amount-field.tsx` is the amount field of a Member's line. `src/screens/member-rows.ts` says who may edit such a row, when it is a field and what a wrong one says, and `mayChangeRows` in `src/permissions/permissions.ts` checks a save of several rows.
- A goal ID that is no UUID is a fault: `src/server/savings.ts` throws on it for every change.
- `useAdjusting` in `src/screens/savings/adjusting.tsx` holds which goals are in Adjust. Browser tests of Savings share `e2e/savings-screen.ts`, and Adjust meeting other changes is in `e2e/savings-adjust.spec.ts`.
