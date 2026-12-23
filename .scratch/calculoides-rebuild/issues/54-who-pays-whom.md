# Who pays whom on the dashboard

Type: build
Status: ready-for-agent
Blocked by: 49, 50

Build step 4. Details: [Who pays whom](23-who-pays-whom.md) points 7 to 10.

## What to build

Members see on the dashboard who should send how much to whom for the categories marked "Show who owes whom".

## Acceptance criteria

- [ ] The section shows every payment for the current month, with the User's own first.
- [ ] It is hidden when no category is marked and when a past month is selected. It says "Nobody owes anything" when everything is even.
- [ ] It carries the note "Based on the categories marked for this. The app doesn't track these payments." It has no button to pay or to create a Transfer.
- [ ] Adding an Expense or a Transfer in a marked category changes the figures.
- [ ] The spec's worked example, entered through the app's server functions, gives B → A €316 and C → A €324.
- [ ] Browser journey 3 adds a category, an Expense and a Transfer, then checks the dashboard and this section, at desktop and phone size.
