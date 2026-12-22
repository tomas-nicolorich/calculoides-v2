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
- **Glossary:** use the terms in the old `shared/CONTEXT.md`. The first ticket that settles or changes a term creates `GLOSSARY.md` in this repo from it, without the implementation details.
- **Users:** only Tomas's household uses the app, so planned downtime is fine.
- **Features:** the seven items in the brief, plus everything usable today. Report any feature that would be dropped before dropping it.
- **Receipts are conditional:** they need a free tier that works. Drop them at the first sign that they complicate the rest of the build.
- **Design:** keep the current look and layout. Design only the screens that don't exist today.
- **Research** stays on local `research/<name>` branches, because the repo has no remote.

## Decisions so far

<!-- one line per resolved ticket: linked title, then the gist -->

- [Neon backups, Postgres driver and receipt storage](issues/02-neon-driver-receipt-storage.md): Neon Free restores only the last 6 hours, so add a daily `pg_dump`; use `node-postgres` with a shared pool; receipts could live in a table in the same database for free.
- [Importing Supabase passwords into Better Auth](issues/03-password-import.md): UUIDs and passwords carry over by copying the bcrypt hashes and overriding `password.verify`; each hash becomes scrypt at the next login. Still needs a rehearsal on real data.
- [Feature inventory](issues/04-feature-inventory.md): six older features would be dropped by the current scope, Member Subset selection among them. The deployed old app also loses Transfers when a category is saved.

## Not yet specified

- **Savings under the new period rule:** how the savings ceiling and the Projected Date behave once the period is settled, including the time zone bug in the target month.
- **Income changes and history:** whether editing an income, or someone joining, changes quotas for months the group has not archived yet.
- **Permissions as a whole:** one list of what an Owner and a Member may do, once the individual rules exist. The old code lets any Member make Transfers for others and change others' Contributions, against the glossary.
- **Error and loading behaviour:** a shared rule for failed saves, empty states and cached data in TanStack Start.
- **Tests and CI:** which old tests carry over, what runs end to end, and where CI runs while the repo has no remote.
- **Old feature specs:** which of the 13 files in `openspec/specs/` still hold and feed the final spec. The feature inventory lists the mismatches; the rule tickets may change more of them.
- **Environments:** how local, preview and production get their database, auth URL and secrets. Depends on the stack test.
- **Order of the build:** whether the brief's six steps still fit once the rules are settled.

## Out of scope

- **Currencies other than the euro:** the app is euro-only today.
- **Other interface languages.**
- **Social login.**
- **Recurring expenses.**
- **Reading amounts from receipt photos:** receipts are attachments only.
- **A new design system:** Tomas will change it at a later date.
