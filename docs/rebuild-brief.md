# Calculoides rebuild brief

Written 2026-12-22 as the input for a wayfinder session. It records what Tomas
decided, what was proposed and approved only as part of the overall plan, and
what is still open.

Nothing is installed or built yet. The evaluation used docs, the npm registry,
the current code and one lint experiment. No prototype of the new stack exists.

## Goal

Rebuild Calculoides, the shared expense and budget app for household groups, on
a new stack in this repo. The new version keeps today's features and design,
restores the features the Next.js port lost, and takes over the existing users
and their data.

The current app is at `/home/tomas/Work/calculoides`
(`tomas-nicolorich/calculoides` on GitHub). It stays live and fixable until the
switch.

## Decided by Tomas

| Topic | Decision | Reason |
|---|---|---|
| Language | TypeScript, with Bun | |
| Framework | TanStack Start | |
| Database | Postgres on Neon, free plan | Convex was rejected (see below). Neon wakes on the next query; Supabase Free pauses after a week idle |
| Versions | Latest releases whenever possible, the LTS line where one exists: Postgres 19, Node 26 | Decided during the stack test |
| ORM | Drizzle 1.0 RC, exact version pinned | Avoids migrating from 0.45 later. Something may still break before 1.0 |
| Hosting | Vercel, "for now" | Replaces the earlier Railway choice |
| Lint | Oxlint, with as many checks on as are beneficial | |
| Data | Bring the existing users and their data, except Expenses and Transfers | Changed on 2026-12-23: Tomas wants a fresh start. See [Migration, switch and rollback](../.scratch/calculoides-rebuild/issues/18-migration-switch.md) |
| Repo | New repo, local only for now | The old app stays live; no Next.js, Prisma or Supabase leftovers |
| Scope | Restore missing features, "like inviting users and the like" | |

## Approved with the plan, open to refinement

Tomas approved these as part of the whole plan and did not discuss them one by
one.

- **Auth:** Better Auth (chosen by Tomas), run inside the app with its tables in
  Neon. See "Why not Neon's managed auth".
- **Runtime:** Bun for installs and scripts, Node for the deployed functions,
  because Vercel's Bun runtime is in beta.
- **Money:** integer cents. Every current amount is `Decimal(12, 2)`, so the
  conversion is exact.
- **Formatting:** Oxfmt. The current repo has no formatter.
- **Oxlint setup:** see "Oxlint".
- **IDs:** keep the current user UUIDs so all records stay linked.
- **Design:** keep the current one.

## Versions checked on 2026-12-22

| Package | Version | Note |
|---|---|---|
| `drizzle-orm`, `drizzle-kit` | 1.0.0-rc.6 (2026-11-20) | Stable is 0.45.4 and 0.31.11 |
| `better-auth` | 1.7.31 | Accepts `drizzle-orm` `>=1.0.0-rc.1 <2.0.0` and `@tanstack/react-start` `^1.0.0` |
| `@tanstack/react-start` | 1.170.1 | |
| `nitro` | 3.0.261221-rc | The latest published version is itself an RC. Vercel's docs pair TanStack Start with Nitro |
| `oxlint` | 1.99.0 | |
| `oxlint-tsgolint` | 7.1.2000 | Backend for type-aware rules; `tsrs` is the newer alternative |
| `oxfmt` | 0.84.0 | |

## Features to restore or add

1. **Invitations.** Send, list pending, accept, decline. Today nothing in the
   app calls the server code, emails link to `/invite/<token>`, which has no
   route, and a group cannot gain a second member from the app.
2. **Archive and undo.** Server code exists without a screen. Today undo works
   for 10 seconds after archiving.
3. **Archive history (new).** Settlements are saved but no screen shows them.
4. **Ownership transfer.** Server code exists without a screen.
5. **Members page in the navigation.** The page exists but only links to itself.
6. **Sign-out, profile and theme toggle on mobile.** They exist only in the
   desktop sidebar.
7. **Rename and delete a group (new).** Neither exists, on the server or in the
   app.

Items 3 and 7 are proposals that go beyond restoring; Tomas saw them in the
approved plan.

The pre-Next.js screens for these are in the old repo's git history:
`frontend/src/features/members/InviteMemberForm.tsx`, `InvitationList.tsx` in
the same folder, and `frontend/src/features/admin/AdminPanel.tsx` (archive and
ownership).

## Problems the new design should fix

From the two audits in the old repo (`docs/audit-2026-11-12.md` and
`docs/audit-2026-11-12-second-pass.md`) and from reading the code. The audits
hold more open items than this list; check them when speccing each area.

- **A category's first transfer restricts the category.** It creates member
  links for all current members, and readers treat "has links" as "restricted",
  so anyone who joins later is excluded. Cause: transfers reference
  `category_members`. Fix: reference `group_members`, or store an explicit
  restricted flag.
- **Two definitions of the current period.** The summary and the savings
  ceiling count the calendar month. Category cards count everything not
  archived. Proposed: "not archived" everywhere.
- **"Delete all" erases archived records**, and any member can run it, although
  the glossary says archives are immutable. Proposed: owner only, unarchived
  records only.
- **Removing a member deletes their history.** Expenses and settlements cascade
  from `group_members`. Found while writing this brief; not discussed yet.
- **Ownership handover runs outside the member-removal transaction.**
- **Password reset works only in the browser that requested it**, and email
  confirmation probably loses its code (read from the code, not tested).
- **Declining can overwrite an accepted invitation**, and email comparison is
  case-sensitive.
- **Category forms ignore failed saves**, and member IDs on a category are not
  checked against the group.
- **No secondary indexes** on foreign keys.
- **The expenses "Total" sums only the current page.**

## Data migration

- Source: Supabase Postgres, schema `calculoides`, defined in the old repo's
  `prisma/schema.prisma`. Password hashes live in Supabase Auth, outside that
  schema.
- Better Auth can import Supabase's bcrypt hashes. Sessions do not carry over,
  so everyone logs in once with their current password. This comes from the
  docs and needs a rehearsal.
- Rehearse on a Neon branch and compare each group's totals with the old app
  before switching.
- The old data does not show which category restrictions were deliberate and
  which came from the transfer bug. Tomas reviews that list.

## Oxlint

Turning on everything is impossible. With every stable category and 12 plugins,
the current code gave 745 active rules and 15,817 findings in 269 files. Some
rules contradict each other (`import/no-default-export` and
`import/no-named-export`), and some ban basic syntax (`oxc/no-async-await`,
`oxc/no-optional-chaining`).

| Category | Findings | Proposed setting |
|---|---|---|
| `correctness` | 360 | error |
| `suspicious` | 1,727 (1,516 are `react-in-jsx-scope`) | error, with exceptions |
| `pedantic` | 1,632 | error, with exceptions |
| `perf` | 195 | error |
| `restriction` | 3,151 | Selected rules, such as no `any`, no non-null `!`, no `console` |
| `style` | 8,751 | Selected rules, such as `consistent-type-imports` and `curly` |

- Type-aware rules are on. Every exception carries a written reason.
- Known exceptions: `react/react-in-jsx-scope`,
  `typescript/prefer-readonly-parameter-types`.
- Plugins: TypeScript, React, jsx-a11y, import, promise, Vitest and Oxlint's
  defaults.
- To repeat the experiment, run `bun run.ts` in
  `/home/tomas/Work/tries/2026-12-22-oxlint-all-on`.

## Build plan (approved 2026-12-22, to be refined)

Replaced on 2026-12-23 by the seven steps in
[Order of the build](../.scratch/calculoides-rebuild/issues/28-build-order.md).

Stop for Tomas's review after each step.

1. **Foundation.** TanStack Start, Oxlint, Oxfmt, tests and CI. One small
   end-to-end slice (sign up, create a group, deploy to Vercel with Neon) tests
   the Drizzle RC and the hosting before anything depends on them.
2. **Data.** Drizzle schema with cents and indexes, plus the calculation logic
   and its tests, ported.
3. **Accounts and groups.** Login, reset, profile, groups, members, invitations,
   ownership.
4. **Money screens.** Dashboard, categories, expenses, transfers, savings.
5. **Archive and history.**
6. **Migration and switch.**

Tomas has to create the Neon project and connect Vercel during step 1.

## Material to carry over from the old repo

- `shared/CONTEXT.md`: the domain glossary. Use its terms.
- `openspec/specs/`: 13 feature specs. The audits did not check them against the
  code.
- `shared/` and `lib/server/services/calculation.ts`: financial logic and tests.
- The two audit files.

## Open questions

- Is "not archived" the right period rule when a group skips archiving for
  several months, given that budgets are monthly?
- What happens to a member's expenses and settlements when they leave?
- Should undoing an archive stay limited to 10 seconds?
- Do invitations expire, can they be cancelled or resent, and what does someone
  without an account see when they open the link?
- What does deleting a group do to its archived records?
- Which existing features, if any, should be dropped instead of ported?
- How will the switch work: is there a write freeze, and how do we roll back?
- Do Drizzle RC, Better Auth, Nitro and Neon work together on Vercel, and which
  Postgres driver should the functions use?
- What is the final Oxlint exception list?
- Which backups does Neon's free plan give us, and are they enough?
- Does the new app reuse the current domain and Resend sender?

## Rejected options

- **Laravel for Rust:** possible, but still beta (v0.3.0) with breaking changes
  in recent releases when checked on 2026-12-11.
- **Convex:** no enforced foreign keys or unique indexes, no decimal type, no
  `SUM` or `COUNT` in queries. Drizzle does not run on its database.
- **Railway:** chosen on 2026-12-11, then replaced by Vercel. Its free plan
  sleeps when idle and has no custom domain for the app; Hobby is $5 a month.
- **Supabase Postgres:** 500 MB free, pauses after a week idle, and Better Auth
  replaces its login.
- **A long-lived branch in the old repo:** fixes to the live app would need to
  be made twice or merged across two very different codebases.

### Why not Neon's managed auth

Neon offers "Managed Better Auth". We are not using it because its Supabase
guide says password users cannot be migrated, its server SDK is only for
Next.js (it lists TanStack Router as supported, but not Start), and it supports
only some plugins. Running Better Auth ourselves costs us its upgrades and
schema migrations, plus a URL and secret for each environment.

## Sources

- https://vercel.com/docs/frameworks/full-stack/tanstack-start
- https://vercel.com/docs/functions/runtimes/bun
- https://neon.com/pricing
- https://neon.com/docs/auth/about
- https://neon.com/docs/auth/roadmap
- https://neon.com/docs/auth/migrate/from-supabase
- https://supabase.com/pricing
- https://oxc.rs/docs/guide/usage/linter/config.html
- https://oxc.rs/docs/guide/usage/linter/type-aware.html
