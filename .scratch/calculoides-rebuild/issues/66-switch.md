# Switch

Type: build
Status: resolved
Blocked by: 65

Build step 7. Details: [Migration, switch and rollback](18-migration-switch.md), "Switch" and "Going back".

## What to build

`calculoides.com` serves the new app, and every Member finds their Groups, categories and Savings Goals in it.

An agent prepares the checklist and the messages. Tomas runs every step, in the first days of a month.

## Acceptance criteria

- [x] Members were told beforehand when it happens, that they log in again with the same password, and that Expenses and Transfers don't move.
- [x] The production database is emptied of made-up data, and the auth address is set to `https://calculoides.com`.
- [x] The old app is paused before the import starts.
- [x] The import runs with the answers from the rehearsal, and the comparison passes. If anything differs, the old app is resumed and the switch stops.
- [x] The domain points to the new app.
- [x] Tomas logs in, adds and deletes an Expense, and receives a password reset email.
- [x] Members are told that it's ready.
- [x] The steps for going back are written down and ready: pause the new app, move the domain, resume the old one, and list the records entered since.

## Comments

### The switch (2026-12-26)

Tomas switched on 2026-12-26 instead of in the first days of a month, after talking with everyone. December 2026 is the first Period. An agent gave him the steps in the chat, so there is no checklist file.

- **Confirmed by Tomas:** the comparison ended with `PASS`, he logged in with his current password, added and deleted an Expense, and received the password reset email.
- **Checked from outside by the agent:** `calculoides.com` serves commit `f15b2f0` and reaches its database, and `www.calculoides.com` redirects to it with status 307.
- **The order that worked:** deploy, pause the old app, empty production, import, compare, move the domains, change `BETTER_AUTH_URL`, deploy again. The last deploy has to come after the domains move, because `bun run deploy` refuses an address that belongs to another Vercel project.
- **Moving a domain away from a paused project works.** Both projects are in the same account.
- **The database keeps Neon's default name,** `neondb`. Tomas asked about renaming it. Nothing depends on the name, and a new database would have added steps to the switch.

### Going back (possible until 2027-01-25)

Only the parts marked "tested" have been tried. Records entered in the new app have to be entered again by hand, and passwords changed there go back to the old ones.

1. Pause `calculoides-v2` in Vercel, under **Settings > General**, so that nobody adds anything more.
2. List what was recorded since the switch. In Neon's **SQL Editor**, on the `production` branch and the database `neondb`, run this query (tested on local made-up data) and keep the result outside Git:

   ```sql
   select g.name as "group", 'Expense' as kind, e.date, c.name as category, e.description,
     u.name as "from", null as "to", round(e.amount_cents / 100.0, 2) as euros
   from expenses e
   join groups g on g.id = e.group_id
   join members m on m.id = e.payer_id
   join users u on u.id = m.user_id
   join period_categories c
     on c.group_id = e.group_id and c.month = e.month and c.category_id = e.category_id
   union all
   select g.name, 'Transfer', t.date, c.name, null,
     giver.name, receiver.name, round(t.amount_cents / 100.0, 2)
   from transfers t
   join groups g on g.id = t.group_id
   join members mg on mg.id = t.giver_id
   join users giver on giver.id = mg.user_id
   join members mr on mr.id = t.receiver_id
   join users receiver on receiver.id = mr.user_id
   join period_categories c
     on c.group_id = t.group_id and c.month = t.month and c.category_id = t.category_id
   order by 1, 3;
   ```

   It doesn't list changes to incomes, Budget Categories, Savings Goals or Members.
3. If the old Supabase project has paused itself, restore it.
4. In `calculoides-v2`, open **Settings > Domains** and remove the redirect from `www.calculoides.com`. The CLI's code (69.10.0) refuses to move a domain that redirects.
5. Move both domains, with the old project's name in place of `OLD-PROJECT`. In the old app, neither one redirects:

   ```sh
   bunx vercel@69.10.0 domains add calculoides.com OLD-PROJECT --force
   bunx vercel@69.10.0 domains add www.calculoides.com OLD-PROJECT --force
   ```

6. Resume the old project under **Settings > General** (tested in the rehearsal), and log in to check.

### For later tickets (2026-12-26)

- **Remove the old app (67):** it can start on 2027-01-25. Until then, keep the old Vercel and Supabase projects, `import-answers.json` in the main checkout, and `~/Work/calculoides-supabase-ca.crt`. Delete the certificate and `OLD_DATABASE_URL` in the vault entry `calculoides-production` along with the old app.
- **Already deleted by Tomas:** `.env.import`, and the deployments of `calculoides-v2` from before `.vercelignore`, which held `.claude/`, `.emails/` and `.check/`.
