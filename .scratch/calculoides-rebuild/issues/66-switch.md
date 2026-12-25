# Switch

Type: build
Status: ready-for-human
Blocked by: 65

Build step 7. Details: [Migration, switch and rollback](18-migration-switch.md), "Switch" and "Going back".

## What to build

`calculoides.com` serves the new app, and every Member finds their Groups, categories and Savings Goals in it.

An agent prepares the checklist and the messages. Tomas runs every step, in the first days of a month.

## Acceptance criteria

- [ ] Members were told beforehand when it happens, that they log in again with the same password, and that Expenses and Transfers don't move.
- [ ] The production database is emptied of made-up data, and the auth address is set to `https://calculoides.com`.
- [ ] The old app is paused before the import starts.
- [ ] The import runs with the answers from the rehearsal, and the comparison passes. If anything differs, the old app is resumed and the switch stops.
- [ ] The domain points to the new app.
- [ ] Tomas logs in, adds and deletes an Expense, and receives a password reset email.
- [ ] Members are told that it's ready.
- [ ] The steps for going back are written down and ready: pause the new app, move the domain, resume the old one, and list the records entered since.

## Comments

### Moving the domain, for the checklist (from ticket 65, 2026-12-25)

Run these only at the switch: each one takes the domain from the old app. Step 13 of [the rehearsal](../../../docs/rehearsal.md) records in ticket 65 whether both projects are in the same account, and which domains the old project has, with their redirects. The repo already records one account ([First deploy](../../../docs/first-deploy.md), step 5).

**Where the domains must end up.** `calculoides.com` shows the app, because `BETTER_AUTH_URL` is `https://calculoides.com`. `www.calculoides.com`, if the old project has it, redirects there as recorded, so it never shows the app on a second address. If the old project redirects the other way, from `calculoides.com` to `www`, turn the redirect around in `calculoides-v2` after the move, under **Settings > Domains**.

**Same account.** For the domain that shows the app in the old project:

```sh
bunx vercel@69.10.0 domains add calculoides.com calculoides-v2 --force
```

The CLI's code (69.10.0) says that domains which redirect to the moved one move with it, and it refuses to move a domain that redirects. So name the one that shows the app, `www.calculoides.com` if that is the one. Then check **Settings > Domains** of `calculoides-v2` against what step 13 recorded. If a redirect is missing, set it there. If it says the configuration is invalid, set the DNS records it shows where the DNS of `calculoides.com` is managed, because each project can have its own.

To go back, run it for `calculoides.com` with the old project's name in place of `calculoides-v2`, and set the redirects back to what step 13 recorded.

**Different accounts.** In `calculoides-v2`, open **Settings > Domains**, choose **Add Existing** and enter each domain, then set its redirect. Vercel asks for a `TXT` record at `_vercel.calculoides.com`: add it where the domain's DNS is managed, which with Vercel's DNS is the old account's **Domains** page. To go back, remove the domains from `calculoides-v2`, add them to the old project again and set their redirects. The old account still owns the domain after this, so keep that account when you delete the old project.

**Not verified:** nobody has moved a domain. In particular, moving one away from a paused project, which the switch does: if Vercel refuses, resume the old app and stop.
