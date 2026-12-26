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

Run these only at the switch: each one takes a domain from the old app. The rehearsal found (2026-12-26, [ticket 65](65-rehearsal.md)) that both projects are in the same account, and that `calculoides.com` and `www.calculoides.com` each show the old app, without a redirect.

**Where the domains must end up.** `calculoides.com` shows the app, because `BETTER_AUTH_URL` is `https://calculoides.com`. `www.calculoides.com` redirects there, so it never shows the app on a second address.

1. Move both. `www` doesn't follow `calculoides.com`, and would stay on the paused old app:

   ```sh
   bunx vercel@69.10.0 domains add calculoides.com calculoides-v2 --force
   bunx vercel@69.10.0 domains add www.calculoides.com calculoides-v2 --force
   ```

2. In `calculoides-v2`, open **Settings > Domains** and make `www.calculoides.com` redirect to `calculoides.com`.
3. If a domain there says its configuration is invalid, set the DNS records it shows where the DNS of `calculoides.com` is managed, because each project can have its own.
4. Open both addresses. Each one must end up on the new app at `https://calculoides.com`.

**To go back,** first remove the redirect from `www.calculoides.com`, because the CLI's code (69.10.0) refuses to move a domain that redirects. Then run both commands with the old project's name in place of `calculoides-v2`.

**Not verified:** nobody has moved a domain. In particular, moving one away from a paused project, which the switch does: if Vercel refuses, resume the old app and stop.
