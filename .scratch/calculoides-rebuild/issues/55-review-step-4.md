# Step 4 review: budget and records

Type: review
Status: resolved
Blocked by: 51, 52, 53, 54

## What to build

Tomas deploys and runs a made-up household for a month on the live app, on a computer and a phone.

## Acceptance criteria

- [x] Browser journey 3 passes at both sizes (`e2e/who-pays-whom.spec.ts`).
- [x] Tomas has run `bun run deploy`.
- [x] Tomas has compared the dashboard, Expenses and Transfers with the old app's look.
- [ ] Tomas has checked a few quotas by hand.
- [x] Tomas approves step 4.

## Try it

Merge the pull request first: `bun run deploy` needs `main`. There is no new migration.

A Group created on the live app this month has no past month yet, so try past months on your machine. `bun run db:seed` gives "Example flat" two months of records; log in as Ada.

1. **Quotas by hand:** in "Example flat", Rent is €1,200 and Ada paid it. With incomes of €2,100, €1,800 and €1,500, Grace owes Ada €400.00 and Alan owes her €333.33.
2. **Dashboard:** change an income, add a category for some Members only, and check who gets a quota.
3. **Expenses and Transfers:** add, filter and delete both, and edit an Expense, on a computer and a phone. Log in as Grace too, who isn't the Owner.
4. **Deleting a category:** once without records, and once with an Expense in it, then "Keep category".
5. **"Delete all"** on Expenses and on Transfers.
6. **A past month** (on your machine): correct an income and a category's amount, and check that the current month keeps its figures.

## Decide

Each ticket lists its smaller choices under "For Tomas to review in 55". These matter most:

1. **Total Remaining Balance** ([47](47-dashboard-incomes.md)). It is total income minus every category's amount, as in the old app. The spec says income minus quotas. They differ only when a category has "No Members selected": its amount then lowers the total, but no Member's own balance. Recommended: keep it, and correct the spec.
2. **Transfers with a Former Member** ([50](50-transfers.md)). A current Member can delete a Transfer they had with someone who has left. Ticket 50 allows it, and [24](24-permissions.md) point 1 leaves it to the Owner. Recommended: keep it, and correct 24.
3. **A category for everyone includes whoever left this month** ([48](48-budget-categories.md)), even a new category, because this month still counts them. Their quotas can then change in the month they leave. Recommended: keep it.
4. **"Delete all" is hidden while dates filter Expenses** ([52](52-delete-all.md)), because no single month is on screen. Recommended: keep it.
5. **Deleting a category while its last record is being deleted** ([51](51-delete-category.md)). The category leaves at once although the dialog said it would stay until the month ends, so there is no "Keep category". Recommended: keep it, because no record is lost.
6. **Leaving, or removing a Member, just after midnight on the last day** (step 3). The dialog names a month that the server doesn't check, so a confirmation after midnight counts the Member for the whole next month. Recommended: refuse it with a message, as incomes and categories now do.

**Decided (2026-12-25):** Tomas agreed with all six recommendations. The spec and [24](24-permissions.md) now say what 1 and 2 decided. For 6, the server refuses a departure that names a month that has ended, the dialog says so, and opening it again names the new month.

## Code review (2026-12-25)

Two reviewers checked the whole step, one against the repo's standards and one against the spec. Fixed, with tests:

- **A Member Subset could become "everyone"** if the last person outside it left while the dialog was open.
- **A form left open past midnight on the last day** changed the new month instead of the one it named. It now changes nothing and says so.

Also fixed: missing skeletons in the Expense and Transfer dialogs, a missing Retry on Who pays whom, words the glossary avoids, and duplicated code.

Not checked: real phones, browsers other than Chromium, and `bun run db:seed` as a command (its code ran against a throwaway database).
