# Order of the build

Type: grilling
Label: wayfinder:grilling
Status: resolved
Blocked by: 25, 26, 27

## Question

Do the brief's six build steps still fit now that the rules are settled?

Decide the order, what each step delivers that can be checked on its own, and where the rehearsal and the switch from [Migration, switch and rollback](18-migration-switch.md) fall. [Data model](17-data-model.md) lists what is still untested, so decide which step proves each item.

[Old feature specs](25-old-feature-specs.md) left these to decide here:

- **First Period:** creating a Group must also create its first Period, because every record needs one.
- **Shared parts:** every screen uses the shared components, the theme and the app's navigation, so they come early.
- **History links:** the month selector and the archive notices link to History, but the brief builds the money screens in step 4 and History in step 5.

[Tests and CI](27-tests-ci.md) puts publishing the repo in the first step, after a scan of its history. Decide when the commit hook, the GitHub workflow and each browser journey start, because each journey needs its screens.

## Answer

The build has seven steps, and Tomas reviews each one before the next starts. This replaces the six steps in [the brief](../../../docs/rebuild-brief.md): its order holds, but Savings is split from the other money screens. Decided with Tomas on 2026-12-23. The terms are in [the glossary](../../../GLOSSARY.md).

| Step | What can be checked | Browser journeys added | Untested items it must prove |
|---|---|---|---|
| 1. Foundation | Sign up, confirm the email and create a Group on the deployed app | The start of 1: sign up, confirm, create a Group | Better Auth with plural table names; `sslmode=verify-full`; `bun run deploy` with the vault; the commit hook; the GitHub workflow and its blocking of keys; the type check's speed; Fallow's rules about exceptions |
| 2. Data and calculations | Tests only: full schema, months, quotas, Settlements | None | The full schema in Drizzle; filling in several skipped months; two writes at the same time; Fallow's mutation testing on the calculations |
| 3. Accounts and Groups | Everything about Users, Members and Invitations | The rest of 1 (inviting and joining), 2 (password reset), 6 (signing out) | Signing up again before confirming; a reset that confirms the email; the notice about an email change |
| 4. Budget and records | Dashboard, Budget Categories, Expenses, Transfers, Who pays whom | 3 (records and dashboard), also at phone size | None |
| 5. Savings | Savings Goals and Contributions | 4 (Savings Goal) | None |
| 6. History | Archive, undo, month pages, printing | 5 (Archive and undo) | None |
| 7. Migration and switch | Import, comparison, rehearsal, switch | None | The import on real data; the real password hashes; the rehearsal's email limit; pausing and resuming the old app; whether both Vercel projects share an account |

The journeys are numbered as in [Tests and CI](27-tests-ci.md). A step isn't finished until its untested items are proven.

**What goes where**

1. **First Period:** creating a Group also creates its first Period from step 1. Step 1 has only the tables this needs, and step 2 adds the rest.
2. **Shared parts:** the theme, the basic shared components and the navigation (sidebar and phone tabs) start in step 1. Menu items appear when their screens exist. Other components arrive with the first screen that uses them.
3. **Server code** is built with its screen. Step 2 has only what everything shares: the schema, the calculations, creating months (skipped ones included), and the function that locks a Period and checks that it is open before a write.
4. **Permissions test:** it starts in step 3 and gains rows with each feature. Step 6 checks that no row of [the permissions table](24-permissions.md) is missing.
5. **History links:** step 4 builds the month selector without "See all months". Step 6 adds that link, the notice about months to archive and the bar on archived months. The server refuses changes to archived months from step 2, with tests.

**Checks and publishing, in step 1**

6. The first code commit adds the commit hook and `bun run check`.
7. An agent then scans the history, and Tomas publishes the repo.
8. The first pull request adds the GitHub workflow. Once it passes, `main` requires it.

**Production before the switch**

9. The new app runs in its final Vercel and Neon projects from step 1, at its `vercel.app` address and with made-up data only. Until the switch, `BETTER_AUTH_URL` is that address, and anyone who finds it could sign up.
10. Tomas deploys at the end of each step, so `bun run deploy` has run many times before the switch.
11. Just before the switch, Tomas empties the database, because the import needs an empty one, and changes `BETTER_AUTH_URL` to `https://calculoides.com`.

**Order inside step 7**

12. The import and comparison scripts, tested on made-up data; Fallow's security scan; the rehearsal; Tomas's approval; the switch, in the first days of the next month. [Migration, switch and rollback](18-migration-switch.md) describes the rehearsal and the switch.
13. Between the rehearsal and the switch, only fixes go in. A fix that touches the schema, the import or the calculations means repeating the rehearsal, with a new Neon branch and Vercel project.

**Rejected:** keeping six steps, because the money screens would be by far the largest review; building History before the money screens, because it would have no records to show.
