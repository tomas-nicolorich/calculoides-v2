# Local, preview and production environments

Type: grilling
Label: wayfinder:grilling
Status: resolved

## Question

How do the local, preview and production environments each get their database, auth URL and secrets?

Decide:

1. Which database local development uses: Postgres in a container or a Neon branch.
2. Whether preview deployments exist at all, and if so, whether each one gets its own Neon branch.
3. How Better Auth learns its URL in each environment. The test app used `VERCEL_PROJECT_PRODUCTION_URL`, and trusted `VERCEL_URL` for other deployments; only production was tested.
4. Who runs migrations against production, and when.
5. How deploys start while the repo has no remote. The stack test used `vercel deploy --prod` from Tomas's machine.
6. What happens to emails outside production. Login needs a confirmed email ([Signup, confirmation and password reset](08-account-flows.md)), so local development needs a way to get the links.

Start from the settings in [Stack test on Vercel and Neon](01-stack-test.md).

## Answer

There are two permanent environments, local and production, plus one temporary rehearsal before the switch. Only production emails every User. Decided with Tomas on 2026-12-23.

| | Local | Rehearsal | Production |
|---|---|---|---|
| Database | Postgres 19 in a container, with made-up data | Neon branch with a copy of the real data | Neon |
| `BETTER_AUTH_URL` | `http://localhost:3000` | its own fixed address | `https://calculoides.com` |
| Emails | terminal and HTML files | real ones to Tomas only, the rest to the Vercel logs | real |
| Resend key | none | its own, sending only | its own |

1. **Local database:** a seed script fills it. No real data goes there.
2. **Previews:** none, except the rehearsal, which is deleted afterwards with its Neon branch and Resend key. [Migration, switch and rollback](18-migration-switch.md) decides its details.
3. **Auth URL:** every environment sets `BETTER_AUTH_URL`, and the app refuses to start without it. This replaces the test app's `VERCEL_PROJECT_PRODUCTION_URL` and `VERCEL_URL`. Until the switch, production uses its `vercel.app` address ([Order of the build](28-build-order.md)).
4. **Deploys and migrations:** Tomas runs `bun run deploy` on his machine. It stops if there are uncommitted changes, if `main` doesn't match GitHub ([Tests and CI](27-tests-ci.md)) or if a check fails, runs the pending migrations on production, and deploys only if they succeed. Vercel's build never changes the database. The old version briefly runs on the new schema, which is fine because planned downtime is.
5. **Local emails:** the app prints each link in the terminal and saves the full email as an HTML file in a folder git ignores. Tests can read the links from those files.
6. **Email design:** the templates are React Email components in the repo, viewed in its local preview server, which needs no Resend key. Uploading templates to Resend's dashboard would need a Full Access key.
7. **Production secrets:** they are Vercel Secrets, with a copy in Tomas's Bitwarden vault because Vercel can't show a Secret again. The direct database address is only in the vault, because only migrations use it.
8. **Reading the vault:** `bun run deploy` uses `omawarden vault get <entry> --field custom.<name>`, so Tomas unlocks the vault first. The vault also locks whenever the laptop's screen is locked.
9. **Auth secret:** each environment has its own.

**Checked:** the Postgres 19 image is on Tomas's machine, and the `omawarden` command and its options exist (read from its help, not run against an entry). The Vercel and Resend facts come from their docs. The deploy command and the rehearsal's email limit are not built or tested.
