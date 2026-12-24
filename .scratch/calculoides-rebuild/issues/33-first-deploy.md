# First deploy and step 1 review

Type: build
Status: resolved
Blocked by: 30, 32, 68

Build step 1. Details: [Local, preview and production environments](22-environments.md), [Tests and CI](27-tests-ci.md) point 14, [Stack test](01-stack-test.md).

## What to build

Tomas runs `bun run deploy`, and the app is live at its `vercel.app` address with made-up data only.

An agent writes the deploy command and an exact checklist. Tomas creates the final Neon and Vercel projects, the Resend key and the vault entries, and runs the command.

## Acceptance criteria

- [x] The Neon project (Postgres 19) and the Vercel functions are both in Frankfurt, on Node 26.
- [x] Both database addresses use `sslmode=verify-full`, and the app connects with them.
- [x] `bun run deploy` stops when there are uncommitted changes, when `main` differs from GitHub, when `bun run check` fails and when a migration fails. Each case is tried or tested.
- [x] It reads the direct database address from the vault, migrates production, and only then deploys. Vercel's build never touches the database.
- [x] After deploying, it confirms that the login page loads and the app reaches its database. If not, it says so and shows how to return to the previous version, without doing it.
- [x] Secrets are Vercel Secrets with a copy in the vault. Production has its own auth secret, and its auth address is the `vercel.app` one.
- [x] On the live app, Tomas signs up, confirms through a real email and creates a Group.
- [x] On the live app, the eleventh wrong password for one email is refused, even when each try sends a different made-up `x-vercel-forwarded-for` header (see [the attempt limits](68-attempt-limits.md)).
- [x] Tomas approves step 1.

## Comments

### The command and the checklist (2026-12-24)

- **Checklist for Tomas:** [First deploy](../../../docs/first-deploy.md).
- **Tested** in `scripts/deploy/`, with real Git and real migrations and with stand-ins for Vercel, the vault and the live app: every stop in the criteria, and the way back that is shown and not taken.
- **Only `calculoides-v2`:** the old app is a project of the same Vercel account. Every command names the new project, and the deploy stops if the live address belongs to another one.
- **The live version is proven:** `/api/health` reads the database and answers with the deployed commit. After a rollback Vercel accepts new deploys without making them live, and the command notices that.
- **Migrations** run through Drizzle's own migrator inside the command, not `drizzle-kit`, so that the address never appears in a command line.
- **Not proven until the first real deploy:** the vault entry, Vercel's build and settings, `sslmode=verify-full`, the real email, and the header Vercel sets.

### Live (2026-12-24)

- **Address:** https://calculoides-v2.vercel.app, at commit `9966960`. Tomas ran the deploy and approved step 1.
- **Checked on the live app:** the login page loads, `/api/health` reads the database and answers with that commit, and the function runs on Node 26 in Frankfurt. The four secrets are Vercel Secrets.
- **Attempt limit:** eleven wrong passwords for one made-up email, each with a different made-up `x-vercel-forwarded-for`. The eleventh was refused, so Vercel does overwrite the header.
- **Reported by Tomas, not checked by an agent:** Postgres 19 on Neon, the copies in the vault, the real confirmation email and the first Group.
