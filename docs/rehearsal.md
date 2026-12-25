# Rehearsal

What Tomas does to try the whole move once on a copy of the real data, shortly before the switch. It builds a temporary Vercel project, Neon database and Resend key that email only you, and deletes them at the end. Production is not touched, and the old app only pauses for a moment in step 12.

Never paste a password, a key or a database address into a chat or a command. They go from each website straight into the vault.

The database commands were run against a local Postgres with made-up data. The steps on websites come from their docs on 2026-12-25 and nobody has clicked through them. **Not verified** marks what neither settles.

## Before you start

- The changes that limit the rehearsal's emails are merged to `main`, and you are in the main checkout of this repo.
- You have an hour or two. Steps 9 to 11 go in one sitting: the comparison must run in the same month (Madrid time) as the import, and a change a Member makes in the old app in between counts as a difference.
- The vault is unlocked. It locks whenever the screen does.
- The Vercel CLI is logged in.

## 1. The vault entry

In Bitwarden, create an entry named exactly `calculoides-rehearsal`. The next steps add seven custom fields of type **Hidden** to it, with these exact names. Make new values: don't copy any from `calculoides-production`.

| Field | From |
|---|---|
| `DATABASE_URL` | step 2 |
| `DATABASE_URL_UNPOOLED` | step 2 |
| `RESEND_API_KEY` | step 3 |
| `BETTER_AUTH_SECRET` | step 4 |
| `EMAIL_RECIPIENTS` | step 4 |
| `BETTER_AUTH_URL` | step 5 |
| `OLD_DATABASE_URL` | step 9 |

## 2. Neon

1. On <https://console.neon.tech>, in the `calculoides` project, open **Branches** and choose **New branch**:
   - Parent branch: `production`
   - Name: `rehearsal`
   - Include: **Branch data and schema**. Production's made-up data comes along and stays unused.
   - **Auto-delete**: **After 7 days**. The preset is 1 day. Seven days means a forgotten copy of the real data deletes itself.
2. Choose the `rehearsal` branch in the menu at the top of the sidebar. A new branch has production's password, so under **Roles**, open the role's menu and choose **Reset password**. Production keeps its own.
3. Still on the `rehearsal` branch, under **Databases**, choose **Add database**. Name it `rehearsal`, and give it the same role as owner. It starts empty, which the import needs.
4. Open **Connect** and choose the branch `rehearsal`, the database `rehearsal` and the role. With **Connection pooling** on, copy the address into `DATABASE_URL`. Turn it off and copy the address into `DATABASE_URL_UNPOOLED`.
5. In both fields, change `sslmode=require` to `sslmode=verify-full`, and check that the database at the end of the address is `/rehearsal`.

## 3. Resend

On <https://resend.com/api-keys>, create a key and copy it into `RESEND_API_KEY`:

- Name: `calculoides-rehearsal`
- Permission: **Sending access**
- Domain: `calculoides.com`

## 4. The auth secret and your address

1. This puts a new secret on the clipboard. Paste it into `BETTER_AUTH_SECRET`.

   ```sh
   openssl rand -base64 32 | wl-copy --trim-newline --sensitive
   ```

2. Into `EMAIL_RECIPIENTS`, type the email address you log in with, and nothing else. It is the only address the rehearsal emails; every other email goes to Vercel's logs. Never type `everyone` here.

## 5. Vercel

1. Create the project:

   ```sh
   bunx vercel@69.10.0 project add calculoides-rehearsal
   ```

2. In the project on <https://vercel.com>, open **Settings > Domains**. If there is no address ending in `.vercel.app`, add `calculoides-rehearsal.vercel.app` or another free name. Put it into `BETTER_AUTH_URL`, with `https://` and without a slash at the end.
3. Open **Settings > Deployment Protection**, turn on **Vercel Authentication** for **All Deployments**, and save. Then only you, logged in to Vercel, can open the rehearsal and the real data behind it. **Not verified** with this app: if pages load but buttons fail, go back to **Standard Protection**, where anyone with the address reaches the login page, and tell the agent.
4. Don't connect the GitHub repo.

## 6. Copy the settings to Vercel

With the vault unlocked, run this. It shows none of the values, and it stops if your address is `everyone`.

```sh
omawarden vault sync
for name in EMAIL_RECIPIENTS DATABASE_URL BETTER_AUTH_URL BETTER_AUTH_SECRET RESEND_API_KEY; do
  value=$(omawarden vault get calculoides-rehearsal --field "custom.$name") || break
  [ "$value" != everyone ] || { echo 'EMAIL_RECIPIENTS must be your address.'; break; }
  printf %s "$value" | bunx vercel@69.10.0 env add "$name" \
    --environment production --sensitive --project calculoides-rehearsal
done
unset value
```

Then check that all five are listed, for Production only:

```sh
bunx vercel@69.10.0 env ls --project calculoides-rehearsal
```

## 7. Migrate and deploy

`bun run deploy` deploys production and nothing else, so the rehearsal is deployed by hand. Run these one at a time, and go on only if each one succeeds:

```sh
git switch main && git pull --ff-only
git status --porcelain                  # prints nothing
bun install --frozen-lockfile
bun run check
DATABASE_URL_UNPOOLED="$(omawarden vault get calculoides-rehearsal --field custom.DATABASE_URL_UNPOOLED)" bun run db:migrate
bunx vercel@69.10.0 deploy --prod --project calculoides-rehearsal --env APP_VERSION="$(git rev-parse HEAD)"
```

- The address in front of `bun run db:migrate` wins over the local one. If the vault can't be read, it stops with `DATABASE_URL_UNPOOLED is not set`.
- Keep `--project calculoides-rehearsal`, and add no `--env EMAIL_RECIPIENTS`.

Then open `/api/health` on the rehearsal address. It shows the commit that `git rev-parse HEAD` prints.

## 8. Prove the email limit, before any real data

The database is still empty.

1. In the Vercel project, open **Logs** in another tab. On the free plan they are kept for 1 hour.
2. On the rehearsal, **Sign Up** as `Limit test` with a second address of your own, for example your address with `+limit` before the `@`.
3. Check all three:
   - The logs have a line `Email not sent, because only one address gets email here. To: …` with that second address.
   - Nothing arrives at the second address, spam folder included.
   - <https://resend.com/emails> lists no email to it.
4. **Sign Up** again with your own address, the one in `EMAIL_RECIPIENTS`. The confirmation email arrives. Don't open its link.

**If any check fails, stop here: load no real data, and tell the agent.**

5. Empty the database. In Neon's **SQL Editor**, choose the branch `rehearsal` and the database `rehearsal`, and run this. It refuses to run in a database with another name.

   ```sql
   do $$
   begin
     if current_database() <> 'rehearsal' then
       raise exception 'This is not the rehearsal database.';
     end if;
     execute (
       select 'truncate table ' || string_agg(format('public.%I', tablename), ', ')
       from pg_tables
       where schemaname = 'public'
     );
   end
   $$;
   ```

Don't sign up or log in again before the comparison passes in step 10. Even a failed login leaves a row, and the import refuses a database that isn't empty.

## 9. The old database's address

1. On <https://supabase.com/dashboard>, open the old app's project. If it has paused itself, restore it.
2. Choose **Connect**, then **Session pooler**, and copy the address into `OLD_DATABASE_URL`. Its user is `postgres.` followed by the project's ID, and its port is 5432.
3. Replace `[YOUR-PASSWORD]` with the database password the old app uses, with special characters percent-encoded. **Don't press Reset database password**: the old app would stop working.
4. In **Database Settings**, under **SSL Configuration**, download the certificate. Save it as `~/Work/calculoides-supabase-ca.crt`, outside the repo. The switch needs it too.
5. At the end of the address in `OLD_DATABASE_URL`, add `?sslmode=verify-full&sslrootcert=/home/YOU/Work/calculoides-supabase-ca.crt`, with your user name for `YOU`. It has to be the full path: `~` doesn't work there.
6. In the main checkout, write `.env.import` from the vault. Git and Vercel ignore it.

   ```sh
   (
     umask 077
     old=$(omawarden vault get calculoides-rehearsal --field custom.OLD_DATABASE_URL) &&
     new=$(omawarden vault get calculoides-rehearsal --field custom.DATABASE_URL_UNPOOLED) &&
     printf "OLD_DATABASE_URL='%s'\nNEW_DATABASE_URL='%s'\n" "$old" "$new" > .env.import
   )
   ```

## 10. The answers, the import and the comparison

1. Run the import. There is no answers file yet, so it writes nothing.

   ```sh
   bun run import
   ```

   - The first line says `Reads …, writes ….` The second host must be the `rehearsal` branch's, as Neon's **Connect** shows it.
   - It lists the Groups with their Members, the restricted categories with a suggestion for each, and the answers file to write.
   - **Not verified:** that Supabase's certificate is accepted from this script, and that the database role may read the logins and every table. If it stops on either, it has written nothing. Send the agent the message, after checking that it holds no address.

2. Read the list, then create `import-answers.json` in the main checkout with the JSON it printed. Git and Vercel ignore it.
   - `demoGroup`: the ID of the Demo Group. This is your confirmation that it is the right one.
   - Each restricted category: `everyone`, or `only these` for the Members listed as linked.
   - Under **Users whose email is not confirmed**, check that none of the addresses is someone else's. Whoever chose the password in the old app could log in once the owner of the address opens a confirmation link.

3. Run `bun run import` again. It marks the Demo Group and ends with `Imported into` the month and what it wrote.
4. **Compare at once, before anyone logs in, you included.** A first login stores the password anew, and the comparison then stops.

   ```sh
   bun run compare
   ```

   The last line must start with `PASS`. Read **Left behind by the import** above it too.

   - `STOP` because of something a Member just changed: empty the database (step 8.5), then run the import and the comparison again.
   - Any other `STOP`: don't log in. Describe the differences to the agent without names or amounts. After a fix to the schema, the import or the calculations, delete the rehearsal (step 14) and start a new one.

5. Keep `import-answers.json`: the switch uses these answers. Copy its contents into the notes of the vault entry `calculoides-production` as well.

## 11. Log in and check

1. On the rehearsal, log in with your current password.
2. In Neon's **SQL Editor**, on the `rehearsal` branch and database, check the stored passwords. This shows no password.

   ```sql
   select format, count(*), string_agg(email, ', ' order by email) as emails
   from (
     select u.email,
       case
         when a.password ~ '^\$2[aby]\$(0[4-9]|[12][0-9]|3[01])\$[./A-Za-z0-9]{53}$' then 'bcrypt'
         when a.password ~ '^[0-9a-f]{32}:[0-9a-f]{128}$' then 'scrypt'
         else 'UNEXPECTED'
       end as format
     from accounts a
     join users u on u.id = a.user_id
   ) as formats
   group by format;
   ```

   Expect a `scrypt` row with your address alone, a `bcrypt` row with everyone else, and no `UNEXPECTED` row. Users the import listed as without a password are in neither.

3. Check the main screens against the old app:
   - **My Groups**: your Groups, without the Demo Group.
   - In each Group, the dashboard: this month, the incomes, and each Budget Category's amount and Budget Quotas. A restricted one shows the right Members. Where nobody responsible has an income, the quotas are now equal.
   - **Members**: names and Owner.
   - **Savings Goals**: target, Current Amount, Contributions and Target Date.
   - Your profile.

   No Expense or Transfer is there, which is intended.
4. Check one email: log out, choose **Forgot password?** and enter your own address. It arrives from `no-reply@calculoides.com`. Its link would change only the rehearsal's password.

## 12. Pause and resume the old app

Pick a moment when nobody is using it.

1. On <https://vercel.com>, open the old app's project, then **Settings > General**. Under **Pause Project**, choose **Pause Project**, type the project's name and confirm.
2. Open <https://calculoides.com>. It shows an error page, `503 DEPLOYMENT_PAUSED`.
3. In the same place in the settings, choose **Resume Project**. Within a few minutes the old app is back, without a new deploy. Log in to check.

**Not verified:** whether pausing also stops the old project's preview and deployment addresses.

## 13. Are both projects in the same account?

```sh
bunx vercel@69.10.0 project ls
```

It lists the projects of the current team. If the old app's project is there next to `calculoides-v2`, they are in the same account. Look also at the old project's **Settings > Domains**, and note which of `calculoides.com` and `www.calculoides.com` it has. Write both answers into ticket 65, because they decide how the switch moves the domain.

**Same account.** At the switch, run this for each domain the old project has:

```sh
bunx vercel@69.10.0 domains add calculoides.com calculoides-v2 --force
```

To go back, run it with the old project's name. Then open **Settings > Domains** of the project that got the domain. If it says the configuration is invalid, set the DNS records it shows where the DNS of `calculoides.com` is managed, because each project can have its own.

**Different accounts.** At the switch, in `calculoides-v2`, open **Settings > Domains**, choose **Add Existing** and enter the domain. Vercel asks for a `TXT` record at `_vercel.calculoides.com`: add it where the domain's DNS is managed, which with Vercel's DNS is the old account's **Domains** page. To go back, remove the domain from `calculoides-v2` and add it to the old project again. The old account still owns the domain after this, so keep that account when you delete the old project.

**Not verified:** moving a domain away from a paused project, which the switch does. If Vercel refuses, resume the old app and stop.

## 14. Delete the rehearsal

As soon as it has passed, and also when a fix means starting over:

1. Vercel: open `calculoides-rehearsal`, then **Settings > General > Delete Project**. Read the name before you confirm.
2. Neon: open the `rehearsal` branch, then the **⋮** menu and **Delete**. It is permanent.
3. Resend: on <https://resend.com/api-keys>, open the menu of `calculoides-rehearsal` and choose **Remove API key**. Leave the other keys.
4. In the main checkout, delete the file with the two addresses: `rm .env.import`.
5. Vault: copy the `OLD_DATABASE_URL` field to `calculoides-production` for the switch, then delete the entry `calculoides-rehearsal`.

Keep `import-answers.json` and the Supabase certificate.
