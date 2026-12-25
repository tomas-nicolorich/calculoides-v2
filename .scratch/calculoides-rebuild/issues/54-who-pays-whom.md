# Who pays whom on the dashboard

Type: build
Status: resolved
Blocked by: 49, 50

Build step 4. Details: [Who pays whom](23-who-pays-whom.md) points 7 to 10.

## What to build

Members see on the dashboard who should send how much to whom for the categories marked "Show who owes whom".

## Acceptance criteria

- [x] The section shows every payment for the current month, with the User's own first.
- [x] It is hidden when no category is marked and when a past month is selected. It says "Nobody owes anything" when everything is even.
- [x] It carries the note "Based on the categories marked for this. The app doesn't track these payments." It has no button to pay or to create a Transfer.
- [x] Adding an Expense or a Transfer in a marked category changes the figures.
- [x] The spec's worked example, entered through the app's server functions, gives B → A €316 and C → A €324.
- [x] Browser journey 3 adds a category, an Expense and a Transfer, then checks the dashboard and this section, at desktop and phone size.

## Comments

### For Tomas to review in 55 (2026-12-25)

**Choices that fill gaps**

- The "Who pays whom" card sits under Remaining Balance. A row shows first names, and you read as "You" in bold.
- After your own payments, the others are in the order the sending Members joined.
- The card has no skeleton. It appears once the month is loaded and has a marked category. If that first load fails, the card is there with the message and Retry, whether or not a category is marked, because nothing can tell yet.
- A marked category in which nobody has a quota ("No Members selected", or €0) still shows the card, with "Nobody owes anything".
- Two Members with the same first name are told apart only by their circles, as in the lists of records.

To try it, run `bun run db:seed`, log in as Ada, open a Group, add a category with "Show who owes whom", then an Expense in it.

### For later tickets (2026-12-25)

- `paymentsOf(budget)` (`screens/dashboard/payments.ts`) lists a month's payments as a screen shows them, or `null` when nothing is marked. History pages (59) can use it for an Open Period. `who-pays-whom.tsx` has the rows.
- Browser journey 3 is `e2e/who-pays-whom.spec.ts`. `src/server/amounts-owed.db.test.ts` enters the spec's worked example through the server functions. Its Members are put straight into the database.
