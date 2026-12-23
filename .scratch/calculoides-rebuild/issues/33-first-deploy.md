# First deploy and step 1 review

Type: build
Status: ready-for-human
Blocked by: 30, 32, 68

Build step 1. Details: [Local, preview and production environments](22-environments.md), [Tests and CI](27-tests-ci.md) point 14, [Stack test](01-stack-test.md).

## What to build

Tomas runs `bun run deploy`, and the app is live at its `vercel.app` address with made-up data only.

An agent writes the deploy command and an exact checklist. Tomas creates the final Neon and Vercel projects, the Resend key and the vault entries, and runs the command.

## Acceptance criteria

- [ ] The Neon project (Postgres 19) and the Vercel functions are both in Frankfurt, on Node 26.
- [ ] Both database addresses use `sslmode=verify-full`, and the app connects with them.
- [ ] `bun run deploy` stops when there are uncommitted changes, when `main` differs from GitHub, when `bun run check` fails and when a migration fails. Each case is tried or tested.
- [ ] It reads the direct database address from the vault, migrates production, and only then deploys. Vercel's build never touches the database.
- [ ] After deploying, it confirms that the login page loads and the app reaches its database. If not, it says so and shows how to return to the previous version, without doing it.
- [ ] Secrets are Vercel Secrets with a copy in the vault. Production has its own auth secret, and its auth address is the `vercel.app` one.
- [ ] On the live app, Tomas signs up, confirms through a real email and creates a Group.
- [ ] On the live app, the eleventh wrong password for one email is refused, even when each try sends a different made-up `x-vercel-forwarded-for` header (see [the attempt limits](68-attempt-limits.md)).
- [ ] Tomas approves step 1.
