# Customise Contributions

Type: build
Status: ready-for-agent
Blocked by: 56

Build step 5. Details: [Savings under the period rule](21-savings-periods.md) points 1 to 3, [Old feature specs](25-old-feature-specs.md), [What happens when a member leaves](06-member-leaves.md) point 4.

## What to build

A Member saves more or less than Income Split suggests and sees what that does to the goal before saving.

## Acceptance criteria

- [ ] "Adjust" edits Contributions inside the goal's card and updates the Projected Date while typing. Save and Cancel end it.
- [ ] Members change only their own Contribution, and the Owner anyone's. The permissions test covers this.
- [ ] A save sends only the rows the User changed, saves all or none, and leaves other Members' customised amounts alone.
- [ ] "Reset to Income Split" returns to the calculated amount, and can be undone before saving.
- [ ] A warning appears when a Member's Contributions to all goals together exceed their Remaining Balance for the current month. It never blocks saving.
- [ ] The ceiling uses the current month whichever month is selected elsewhere, and matches the dashboard's figure.
- [ ] When someone leaves, customised Contributions of the others stay and the rest are recalculated.
- [ ] Opening Edit ends an open Adjust.
- [ ] Browser journey 4 creates a goal and customises a Contribution.
