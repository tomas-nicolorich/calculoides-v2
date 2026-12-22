# Importing Supabase passwords into Better Auth

Type: research
Label: wayfinder:research
Status: resolved

## Question

How do the existing users move from Supabase Auth to Better Auth 1.7 while keeping their UUIDs and current passwords?

Cover how to read the bcrypt hashes out of Supabase, how Better Auth verifies them (its default hash is not bcrypt), where the hashes go in its tables, how to make it use UUIDs, what happens to email-confirmed status, and whether a bcrypt library runs in Vercel's Node functions.

## Answer

Users can keep their UUIDs and current passwords. Full findings and the 10-item rehearsal list: `git show research/password-import:docs/research/password-import.md`.

1. Read `auth.users` over SQL, because the Auth API never returns hashes. Join `calculoides.users` for the name.
2. Insert with Drizzle: keep the UUID as `user.id`, lowercase the email, and set `emailVerified` from `email_confirmed_at`. Add one `account` row per user with `providerId: 'credential'`, `accountId` set to the user id, and the hash unchanged in `password`.
3. Set `advanced.database.generateId: "uuid"` before generating the schema.
4. Override `password.verify` to use `bcryptjs` for `$2` hashes and Better Auth's scrypt for the rest. Without the override, sign-in throws `Invalid password hash`.
5. Rehash to scrypt in an after hook on `/sign-in/email`. Remove the override and `bcryptjs` once no `$2` hashes remain.

Don't run Better Auth's Supabase migration guide as written: it takes names from Supabase metadata, which this app doesn't use, and skips users without an `email` identity row.

**Tested** with Better Auth 1.7.31 in memory, on Node and Bun, with a made-up password: steps 3 to 5. Rerun with `/home/tomas/Work/tries/2026-12-22-bcrypt-import-check/check/run.sh`.

**Not tested:** anything against Postgres, Supabase, Neon or Vercel. `bcryptjs` on Vercel is inferred from it being pure JavaScript. The real users' hashes and confirmation status have not been looked at.
