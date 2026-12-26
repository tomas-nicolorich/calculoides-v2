# Rehearsal

Type: build
Status: resolved
Blocked by: 64

Build step 7. Details: [Migration, switch and rollback](18-migration-switch.md) points 9 and 10, [Local, preview and production environments](22-environments.md).

## What to build

The whole move runs once on a copy of the real data, in a temporary environment that emails only Tomas.

An agent builds the email limit, runs the security scan and writes an exact checklist. Tomas creates the Neon branch, Vercel project and Resend key, and runs the steps that touch real data.

## Acceptance criteria

- [x] In the rehearsal environment, emails to anyone but Tomas go to the Vercel logs. A test covers this before any real data is loaded.
- [x] Fallow's security scan has run, and each finding is fixed or has a written reason.
- [x] The import runs on the real data, and the comparison passes.
- [x] Tomas has confirmed the Demo Group and answered "everyone" or "only these" for each restricted category. The answers are kept outside Git for the switch.
- [x] Tomas logs in with the current password, and every other hash has the expected format.
- [x] Tomas has checked the main screens and one email.
- [x] Pausing and resuming the old app has been tried once.
- [x] It is known whether both Vercel projects are in the same account, and the checklist for moving the domain fits that.
- [x] After it passes, Tomas deletes the Neon branch, its Vercel project and its Resend key.

Until the switch, only fixes go in. A fix to the schema, the import or the calculations means repeating the rehearsal in a new environment.

## Comments

**The rehearsal passed on 2026-12-26.** Tomas ran every step of the checklist on the real data, confirmed that each check passed, and deleted the rehearsal. The import's first run also settled two points the checklist marks as not verified: the script accepts Supabase's certificate, and the database role can read every table the import needs. It listed no unconfirmed User. The comments below were written before the rehearsal.

The agent's part is done (2026-12-25): the email limit, the security scan and the checklist, [docs/rehearsal.md](../../../docs/rehearsal.md). Nothing has contacted Supabase, Neon, Resend or the Vercel account. The other criteria are Tomas's, and so is the first one until the rehearsal exists: tests cover the limit, and step 8 of the checklist proves it on the deployed app.

### What the rehearsal found about the domains (step 13, 2026-12-26)

- **Account:** both Vercel projects are in the same account. Tomas checked it.
- **Domains:** `calculoides.com` and `www.calculoides.com` each show the old app, and neither redirects to the other. So `www` doesn't move along with `calculoides.com`: the switch moves both, then makes `www` redirect. [Ticket 66](66-switch.md), Comments, has the steps.

### How the app tells the rehearsal from production

It doesn't guess. An app with a Resend key reads `EMAIL_RECIPIENTS`, which is `everyone` or one address, and refuses to start without it. `bun run deploy`, which can only deploy production, passes `everyone` to the deployment it makes. The rehearsal's Vercel project holds Tomas's address, from its own vault entry.

- A forgotten or unreadable setting stops the app. A mistyped address matches nobody, so everything goes to the log.
- No vault entry or Vercel setting holds `everyone`, so copying production's settings can't bring it along.
- Rejected: reading the address people open (production is on a `vercel.app` address until the switch) and Vercel's system variables (the rehearsal is also a "production" deployment there).
- Left open: someone typing `everyone` into the rehearsal by hand. The copy command of step 6 refuses it, and step 8 shows the result before any real data is loaded.

### Fallow's security scan (3.59.1, 2026-12-25)

`fallow security` reported two candidates, and the opt-in `hardcoded-secret` and `secret-to-network` checks two more. None is a real fault.

| Where | Candidate | Why it is safe |
|---|---|---|
| `src/screens/query-client.ts:14` | Open redirect | The target comes from `loginAddress`, which always starts with `/login`. The screen only goes into its `next` parameter, encoded, and the login page follows `next` only to a path of the app (`return-to.test.ts`). |
| `scripts/deploy/steps.ts:115` | Server-side request forgery | It runs on Tomas's machine, not in the app. The address is `BETTER_AUTH_URL` from his vault, which must be `https://` and a host. |
| `e2e/server.ts:57` | Hardcoded secret | A made-up secret for an app that listens on `127.0.0.1` with a throwaway database. Production and the rehearsal have random ones. |
| `scripts/shots.ts:129` | Hardcoded secret | The same made-up secret, to fill a throwaway database for pictures. |

The scan can't check whether server secrets reach the browser here, because the app has no `"use client"` files. A search of the built browser files for the settings' names and the made-up secrets found nothing. It also can't follow some calls; the ones it listed are in tests.

One real fault was found outside the scan and fixed: `vercel deploy` uploads the folder it runs in and doesn't read `.gitignore` (checked in the CLI's code, 69.10.0). It would have uploaded `.env.import`, with both database passwords, and `import-answers.json`. `.vercelignore` now lists everything Git ignores, and `scripts/deploy/upload.test.ts` checks it.

### For Tomas to review (2026-12-25)

**Tomas agreed on 2026-12-26** with what the checklist adds, the links in the log, deciding about someone else's address only if the rehearsal finds one, and where `www` redirects. He still has to look at the source of the earlier deploys.

- **Earlier deploys** uploaded whatever was in the folder then, such as `.claude/` (settings and worktrees), `.emails/` and `.check/`. Look at the source of the deployments of `calculoides-v2`, and delete any you don't want kept.
- **The log** of the rehearsal holds, for each email not sent, the address, the subject and the link. The links work on the rehearsal.
- **Only the exact address** gets email, ignoring capitals. `you+something@` does not.
- **A production deploy by hand**, without `bun run deploy`, makes an app that doesn't start. Not verified: whether **Redeploy** on Vercel's website keeps the setting. A rollback does, because it brings back the same deployment.
- **The checklist adds** three things the ticket doesn't ask for: the rehearsal is closed to anyone but you with Vercel Authentication, its Neon branch gets a new password, and the branch deletes itself after 7 days.
- **Not verified**, and marked in the checklist: Supabase's certificate and the database role from the import script, Vercel Authentication with this app, and whether pausing also stops the old project's other addresses. No website step was clicked through. Moving the domain is not verified either ([ticket 66](66-switch.md), Comments).
- **Someone else's address** among the unconfirmed Users (step 10): the checklist tells you to stop and decide, because no ticket says what to do. The import can't leave out one User. A password reset by the owner of the address ends the other person's access.
- **`www.calculoides.com`:** ticket 66's note has `calculoides.com` show the app and `www` redirect to it, also if the old project does the opposite, because the app answers at one address.

### For later tickets (2026-12-25)

- **Switch (66):** `BETTER_AUTH_URL` becomes `https://calculoides.com` in the vault and on Vercel, followed by `bun run deploy`. Production's made-up data has to be emptied before the import. The commands that move the domain are in [ticket 66](66-switch.md), Comments. Step 13 of the checklist confirms the shared account and records the domains and their redirects.
