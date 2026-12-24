# Tests and CI

Type: grilling
Label: wayfinder:grilling
Status: resolved

## Question

Which old tests carry over, what runs end to end, and is anything needed beyond the checks in `bun run deploy`?

The repo has no remote, so it has no hosted CI. [Local, preview and production environments](22-environments.md) covers what a deploy checks. Decide how to test the rules, including the calculations and [the permissions](24-permissions.md), and which tests need a real Postgres.

[Old feature specs](25-old-feature-specs.md) left these to decide here:

- **Income Split's rounding:** €100 over 3 months rounds down to €33.33 a month, so the Projected Date lands one month later than [Savings under the period rule](21-savings-periods.md) intends. Decide whether the monthly total rounds up.
- **Cents that don't divide evenly:** the old code gives all of Income Split's leftover cents to the Member with the highest income, so an amount can differ from its percentage by several cents. The old spec promises one cent.
- **Tests to include:** signing out leaves no cached data, and leaving a Group deletes the Member's customised Contributions. The database doesn't delete them by itself, because Former Members keep their row.

## Answer

One command, `bun run check`, runs every check. Quick checks run on each commit, GitHub runs all of them on each pull request, and Tomas deploys by hand. Decided with Tomas on 2026-12-23. The terms are in [the glossary](../../../GLOSSARY.md).

**Rounding**

1. **Income Split's monthly total** rounds up to the next cent: €100 over 3 months asks for €33.34 a month. The goal then finishes in the intended month, at most a few cents over.
2. **Leftover cents** go one each to different Members, starting with whoever lost most to rounding, as Budget Quotas already do. Every Contribution then stays within one cent of an exact split by income. Changed by Tomas on 2026-12-24: it was a split by the displayed Income Percentage, which made equal earners pay different amounts.

**Tests**

3. **Carried over:** the calculation tests, rewritten in cents and for the new month rules, and the behaviour tests of any shared component that is ported. New tests written from the tickets replace the rest.
4. **Database:** every test that reads or writes data uses a real Postgres 19 container, never a fake database. Pure calculations run without it. Tests set today's date themselves, to cover month changes in Madrid time. Some tests make two writes at the same time.
5. **Permissions:** one test goes through every row of [the permissions table](24-permissions.md) as Owner, Member, Former Member and outsider, calling the server directly. It covers whose record it is, and past and archived months. Hidden buttons get only a few screen tests.
6. **Leaving a Group** has a test that the Member's customised Contributions are deleted.
7. **End to end:** six journeys run in Chromium at desktop size, against the production build and a local database. Journey 3 also runs at phone size.
   1. Sign up, confirm the email, create a Group, invite someone, and have them join.
   2. Reset a password and log in again.
   3. Add a category, an Expense and a Transfer, then check the dashboard and Who pays whom.
   4. Create a Savings Goal and customise a Contribution.
   5. Archive a month, open its Monthly Report, and undo.
   6. Sign out and check that no cached data remains.

**Checks**

| When | What runs |
|---|---|
| Every commit | The Oxfmt check, Oxlint with type-aware rules, the type check and Fallow, on the whole project. A failure refuses the commit, and nothing rewrites files |
| `bun run check` | The same, plus all tests, the build and the six journeys |
| Pull requests, on GitHub | `bun run check`; a pull request can't be merged until it passes |
| `bun run deploy` | `bun run check` first |

8. **No coverage target.**
9. **Fallow** covers what Oxlint can't see across files. These five block a commit, as errors from the first commit:
   - **Dead code:** unused files, exports, types and packages.
   - **Duplication:** the same block in two places, tests excluded.
   - **Boundaries:** calculations import nothing from screens, server or database code. Screens never import database code; they go through server functions.
   - **Project bans:** only one file reads today's date, and only one rounds money.
   - **Complexity:** Fallow's default limits, 20 (cyclomatic) and 15 (cognitive).
10. **Fallow exceptions** need a written reason, and one that is no longer needed also fails.
11. **Run by hand:** Fallow's security scan before the switch, and its mutation testing on the calculations.
12. **Not used from Fallow:** import cycles (Oxlint has them), styling checks (the design will change later), health and test-risk scores (they are estimates), feature flags (the app has none), and production coverage (it needs a license).

**Git and deploys**

13. **Branches:** only `main` plus short branches, merged through pull requests. Merging puts nothing live.
14. **Deploys stay manual.** `bun run deploy` works only from a `main` that matches GitHub. It runs the check, migrates and deploys as [Local, preview and production environments](22-environments.md) says. Then it confirms on the live site that the login page loads and the app reaches its database. If that fails, it says so and shows how to return to the previous version. It doesn't go back by itself, because the database changes would stay.
15. **The repo becomes public** on GitHub in the first build step, with its docs and history. GitHub blocks direct pushes to `main` and pushes that contain known kinds of keys. An agent scans the whole history again just before the first push.
16. **Real data never goes into Git,** including the rehearsal's results and the list of restricted categories that Tomas reviews.

**Rejected:** a `develop` branch, because the old repo's fixes waited there and never reached the live app; deploying on every push to `main`, because Tomas wants deploys to stay manual; removing the docs from the history, because it holds nothing secret and every commit so far is planning docs; a private repo, because GitHub's free plan can't protect `main` there.

**Checked:** Oxlint 1.99.0 lists no rule for unused files, exports or packages, or for copied code. Fallow 3.59.1 ran on a copy of the old app and on the TanStack Start test app, where it handled the routes correctly. In the old app it found 41 unused type exports and 23 duplicated blocks, and it enforced trial boundaries and bans. Oxlint takes about 2 s there and Fallow's main checks 0.3 s. The copies are in `/home/tomas/Work/tries/2026-12-23-fallow-calculoides`. A scan of all 32 commits found no secrets and no Users' emails. GitHub's plan limits come from its docs.

**Not tested:** the commit hook, the GitHub workflow, GitHub's blocking of keys, the type check's speed, Fallow's mutation testing, and its rules about exceptions.
