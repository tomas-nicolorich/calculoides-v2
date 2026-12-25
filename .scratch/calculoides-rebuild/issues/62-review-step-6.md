# Step 6 review: History

Type: review
Status: resolved
Blocked by: 61

## What to build

Every screen is finished. An agent checks that nothing in the spec is missing, and Tomas deploys and tries the whole app.

## Acceptance criteria

- [x] The permissions test covers every row of the spec's permissions table, for Owner, Member, Former Member and outsider, including past and archived months.
- [x] An agent has gone through user stories 1 to 138 and listed any that the app doesn't meet. Each one is fixed or accepted by Tomas.
- [x] All six browser journeys pass.
- [x] Tomas has run `bun run deploy`, archived and undone a month, and printed both documents.
- [x] Tomas approves step 6.

## Try it

Merge the pull request first: `bun run deploy` needs `main`. There is no new migration and no new dependency.

On your machine, `bun run db:seed` gives "Example flat" an archived month (October 2026), an empty one (September) and one to archive (November). A local database that already has October gets neither October's records nor September. Log in as Ada, the Owner. The figures below are for December 2026.

1. **The notice:** the dashboard, Expenses and Transfers say that a past month still needs archiving. "Review November" opens its page.
2. **Archive November:** the dialog shows Ada €666.10 over quota, Grace €449.75 under and Alan €308.80 under, with 28 Expenses for €2,057.55 and no Transfers. Archive it, then try "Undo" in the message.
3. **One Settlement by hand:** Ada earns €2,100 of the €5,400, so Ada's quota is €777.78 of Rent, Groceries and Utilities (€2,000). Car (€150) is for Ada and Grace only, and Ada's part is €80.77. That makes €858.55. Ada paid €1,524.65, which is €666.10 more.
4. **An archived month:** choose October on the dashboard. The bar links to its page, and nothing can be added or changed.
5. **Print both documents** from October's page, with dark mode on. Please check that the real print window opens: the tests replace it, and make their PDFs another way.
6. **As Grace,** who isn't the Owner: the notice says that the Owner can archive the month, and there is no Archive or Undo button. Printing works.
7. **An empty month:** September says "No records", opens, and prints a Monthly Plan.
8. **On a phone:** the History tab, a month's page and both dialogs.

## Decide

Tickets [59](59-history-pages.md), [60](60-archive-undo.md) and [61](61-print-documents.md) list their smaller choices under "For Tomas to review". These matter most:

1. **Story 22, old passwords, isn't met yet.** Ticket [63](63-import-script.md) builds it with the import. Recommended: accept it here.
2. **An archived month hides the percentage inside a category.** An Archive doesn't save it, and calculating it again could change an archived month. Saving it needs a migration. Recommended: keep it hidden, because the quotas still show.
3. **A month can't be archived if one Member's payments add up to more than €21,474,836.47,** or their quotas do. The database column holds no more, and the dialog only says that the save couldn't be confirmed. Lifting the limit needs a migration. Recommended: leave it.
4. **The Owner can archive a month without records,** from its page. The notice never lists it. Recommended: keep it.
5. **"Undo" in the message opens the same confirmation as "Undo Archive".** The prototype undid at once. Recommended: keep the confirmation, because an undo deletes the Settlements.
6. **A Print button loads the month again before it prints.** If that fails, it prints what is on the page, under "Couldn't refresh. These figures may be out of date." Recommended: keep it.
7. **"Left after quota" can differ between the two documents.** The Plan counts quotas before Transfers, and the Report after them. Recommended: keep it, because the Plan is for before any spending.

**Decided (2026-12-25):** Tomas agreed with all seven recommendations, so nothing changes.

## User stories (2026-12-25)

An agent compared stories 1 to 138 with the code and the tests, by reading them. The app met 136.

- **Story 138** was met in part. The dashboard's empty Transfers card now says how to record one.
- **Story 22** waits for ticket 63.

## Code review (2026-12-25)

Two reviewers checked the whole step, one against the repo's standards and one against the spec. Fixed:

- **Two Members with the same name** gave a printed document extra columns with wrong quotas.
- **A document printed old figures** without saying so, after a failed refresh or on a page left open.
- **A saved Archive looked as if it hadn't been saved** when the page couldn't load again after it.
- **"Undo" in the message** stayed for someone who had stopped being the Owner.
- **The Print buttons vanished** without a message when the Group couldn't load.
- **The permissions test** missed past and archived months for Expenses and Transfers, and some changes that it wouldn't have noticed. It is complete now, and found no wrong permission.

Also fixed: duplicated rules, unclear names, outdated comments, and tests that proved too little.

Not checked: a real print window or printer, real phones, and browsers other than Chromium.
