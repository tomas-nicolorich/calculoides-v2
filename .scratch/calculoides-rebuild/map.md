# Calculoides rebuild

Label: wayfinder:map

## Destination

One spec for the whole Calculoides rebuild, including moving the users and data and switching over, with every open question answered and ready to split into build tickets.

## Notes

- **Start here:** read [the rebuild brief](../../docs/rebuild-brief.md). Its "Decided by Tomas" and "Approved with the plan" sections are final unless the stack test breaks one. Only the Oxlint exception list is reopened.
- **Old app:** `/home/tomas/Work/calculoides`. Read it, don't change it. Its two audits are in `docs/`, and its glossary is `shared/CONTEXT.md`.
- **Tracker:** local Markdown, one file per ticket in `issues/`. `Type:` is the ticket type, `Status:` is `open`, `claimed` or `resolved`, and `Blocked by:` lists ticket numbers. A ticket can be taken when it is `open` and every ticket it lists is `resolved`; take the lowest number first. To resolve one, add an `## Answer` section, set `Status: resolved` and link it under "Decisions so far".
- **Planning only,** with one exception: the stack test deploys a throwaway app, with its code in `~/Work/tries`.
- **Skills:** `grilling` and `domain-modeling` for grilling tickets, `prototype` for prototype tickets, `research` for research tickets.
- **Glossary:** use the terms in [`GLOSSARY.md`](../../GLOSSARY.md), and update it when a ticket settles or changes a term.
- **Users:** one real Group plus a Demo Group, 9 Users in total, so planned downtime is fine.
- **Features:** the seven items in the brief, plus everything usable today, plus printing the Monthly Plan and Monthly Report, which Tomas added in [Archive, undo and history rules](issues/10-archive-rules.md), plus a dashboard section for [Who pays whom](issues/23-who-pays-whom.md). Report any feature that would be dropped before dropping it.
- **Design:** keep the current look and layout. Design only the screens that don't exist today.
- **Research** stays on local `research/<name>` branches, until the repo is published. Publish them with it, because tickets link to them.

## Decisions so far

<!-- one line per resolved ticket: linked title, then the gist -->

- [Stack test on Vercel and Neon](issues/01-stack-test.md): the whole stack works deployed, on Node 26 and Postgres 19 in Frankfurt; a request takes about 0.13 s warm and 0.9 s when Neon has been asleep.
- [Neon backups, Postgres driver and receipt storage](issues/02-neon-driver-receipt-storage.md): no backups for now beyond Neon's own 6-hour restore; use `node-postgres` with a shared pool; receipts could live in a table in the same database for free.
- [Importing Supabase passwords into Better Auth](issues/03-password-import.md): UUIDs and passwords carry over by copying the bcrypt hashes and overriding `password.verify`; each hash becomes scrypt at the next login. Still needs a rehearsal on real data.
- [Feature inventory](issues/04-feature-inventory.md): six older features would be dropped by the current scope, Member Subset selection among them. The deployed old app also loses Transfers when a category is saved.
- [What a period is](issues/05-what-a-period-is.md): one calendar month in Madrid time, with its own full budget; records count in the month of their date, which can't be in the future; the Owner archives ended months one at a time, and archived months refuse changes.
- [What happens when a member leaves](issues/06-member-leaves.md): their records stay under their name and they keep their quotas for the month they leave; Contributions and access stop at once; a leaving Owner picks the next one; the last Member deletes the Group instead.
- [Invitation rules](issues/07-invitation-rules.md): only the Owner invites; a link lasts 7 days and works only for the invited email; the Owner can cancel or resend it; signing up through it confirms the email; joining requires entering an income.
- [Signup, confirmation and password reset](issues/08-account-flows.md): emails must be confirmed before use; new passwords need 8 characters; a reset logs out every device; logins last 30 days; Users can change their email; the app stays on `calculoides.com` and sends from `no-reply@calculoides.com`.
- [Oxlint exception list](issues/09-oxlint-exceptions.md): four categories plus 17 selected rules, all as errors; six rules off everywhere and five in tests; files stop at 500 lines and functions at 150; type-aware rules run on `oxlint-tsgolint`.
- [Archive, undo and history rules](issues/10-archive-rules.md): an Archive saves a full snapshot of the month that every Member can read; the Owner can undo it at any time; a Settlement shows over or under quota, not who pays whom; Members can print a Monthly Plan and a Monthly Report.
- [Deleting groups, categories and "Delete all"](issues/12-deleting.md): deletes are permanent and archived months refuse them; Members delete only their own Expenses and Transfers; a used category stays until the month ends; "Delete all" covers one open month; only the Owner deletes a Group, archives included.
- [Invitation and members screens](issues/14-invitation-members-screens.md): one Members page for members, invitations and Group settings, split into tabs on phones only; on phones it is reached through the More tab; joining and entering an income share one card.
- [Archive and history screens](issues/15-archive-history-screens.md): a History page lists every month, and each month's page has the archive, undo and print buttons; phone tabs become Dashboard, Records, Savings, History and More; the printed documents are plain tables.
- [Mobile account menu](issues/16-mobile-account-menu.md): outside a Group, phones show two tabs, Groups and More; More opens the same sheet as inside a Group, with Profile, dark mode and Sign Out.
- [Lost features to bring back](issues/19-lost-features.md): choosing a Member Subset, Reload and Retry, and error messages come back; a "See expenses" link replaces the list inside a category; switching Group keeps the section; join date and income stay out of the member list.
- [Category restrictions and transfers](issues/11-category-restrictions-transfers.md): a category saved with all Members selected also takes in later joiners, and a Member Subset never grows; anyone can pay an Expense in any category; a Transfer is recorded by its giver, its receiver or the Owner, and can't exceed the giver's quota.
- [Income changes and open periods](issues/20-income-changes-open-periods.md): each Period keeps its own incomes, Members and category amounts; changes and joins apply from the Current Period; only the Owner can correct a past Open Period; undoing an Archive brings back that month's own figures.
- [Savings under the period rule](issues/21-savings-periods.md): the ceiling is income minus Budget Quotas in the Current Period, covers a Member's Contributions to all goals together, and only warns; targets and projections are calendar months; months remaining leave out the current and target months.
- [Local, preview and production environments](issues/22-environments.md): local uses a Postgres container and never sends email; no previews except one rehearsal before the switch; Tomas runs `bun run deploy`, which checks, migrates and deploys; secrets live in Vercel and the Bitwarden vault.
- [Who pays whom](issues/23-who-pays-whom.md): a reference-only section adds up what each Member should send to whom across the categories marked for it; nobody owes more than their quotas; payments aren't tracked, and Settlements stay unchanged.
- [Data model](issues/17-data-model.md): each Period has its own copy of Members, incomes and categories; an Archive also saves its results; the database checks how records fit together, and the app enforces open months, dates, the Transfer limit and permissions.
- [Migration, switch and rollback](issues/18-migration-switch.md): the new app starts fresh in the month of the switch; Users, passwords, Groups, Members, categories and Savings Goals move, but no Expenses or Transfers; one rehearsal comes first; the old app stays paused for 30 days in case we go back.
- [Permissions as a whole](issues/24-permissions.md): Members manage their own Expenses, Transfers, incomes and Contributions, and can create and edit any category or Savings Goal; only the Owner acts for others, deletes shared things, corrects past months, archives and runs the Group.
- [Old feature specs](issues/25-old-feature-specs.md): 38 of the 71 old requirements stay, 21 change and 12 drop; months without records open in History; past months on the dashboard hide Who pays whom and the category buttons, except the Owner's "Correct amount"; the "Complete your profile" screen goes.
- [Error and loading behaviour](issues/26-error-loading.md): screens show the data they have and refresh it in the background after 30 seconds; nothing shows as saved before the server confirms; failed dialogs stay open and can be retried without duplicates; the last save wins, and an Archive uses the data at the moment of confirming.
- [Tests and CI](issues/27-tests-ci.md): `bun run check` covers format, lint, types, Fallow, tests on a real Postgres, the build and six browser journeys, and the quick checks run on every commit; the repo goes public, with only `main` and pull requests; deploys stay manual; Income Split rounds up.
- [Order of the build](issues/28-build-order.md): seven steps, with a review after each: foundation, data, accounts and Groups, budget and records, Savings, History, then the switch; until then the new app runs at its `vercel.app` address with made-up data.

## Not yet specified

Nothing: every ticket is resolved, and the spec can be written.

## Out of scope

- **Currencies other than the euro:** the app is euro-only today.
- **Other interface languages.**
- **Social login.**
- **Recurring expenses.**
- **Receipts:** attaching photos or PDFs to Expenses adds too much to the build, even though storage is free. See [Receipts: keep or drop](issues/13-receipts.md).
- **A new design system:** Tomas will change it at a later date.
