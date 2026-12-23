# Dashboard with incomes and months

Type: build
Status: ready-for-agent
Blocked by: 46

Build step 4. Spec: "Loading and saving" and "Screens" in [the spec](../spec.md). Details: [Income changes and open periods](20-income-changes-open-periods.md), [Archive and history screens](15-archive-history-screens.md) point 5, [Error and loading behaviour](26-error-loading.md).

## What to build

A Member opens a Group's dashboard for any month, sees incomes and Remaining Balance, and changes their own income. This ticket also sets the loading and saving behaviour that every later screen reuses.

## Acceptance criteria

**Dashboard**

- [ ] It shows total income, each Member's Income Percentage and the Remaining Balance in total and per Member, using that month's own Members and incomes.
- [ ] The month selector sits beside the title, with arrows and a menu of all months. It opens on the current month and stops there. The link "See all months" comes with History.
- [ ] A Member edits only their own income; the Owner edits anyone's and saves several at once, all or none. The change applies to the whole current month and later ones, and the text says so.
- [ ] Past months show no income editing yet. The permissions test covers the income rows.

**Shared loading and saving**

- [ ] Each section loads on its own with a skeleton. If it fails, it retries once and then shows a message with Retry, while the others keep working.
- [ ] Data is fresh for 30 seconds, then reloads in the background when a screen opens, the window regains focus or the connection returns. If that fails, the old figures stay under "Couldn't refresh. These figures may be out of date."
- [ ] Switching Group or month never shows one's figures under the other's name.
- [ ] Nothing looks saved before the server confirms. While saving, the button shows "Saving…" and can't be pressed twice.
- [ ] A failed save keeps the form open with the input. A lost connection says "We couldn't confirm that this was saved. Try again."
- [ ] A successful save refreshes all of that Group's data.
- [ ] The dashboard has a Reload button.
