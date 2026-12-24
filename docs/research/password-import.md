# Importing Supabase passwords into Better Auth

Researched 2026-12-22 against Better Auth 1.7.31, Supabase Auth `2732acc`
(2026-12-17) and the vendors' docs. No database was read.

## Short answer

Users can keep their UUIDs and passwords. The import is one script and a few
lines of auth config.

1. Read `auth.users` (with the name from `calculoides.users`) over SQL.
2. Insert one `user` row per person with the same UUID, and one `account` row
   with `providerId = 'credential'`, `accountId = user.id` and the bcrypt hash
   in `password`.
3. Set `advanced.database.generateId: "uuid"` before generating the schema.
4. Override only `password.verify`: check hashes starting with `$2` with
   `bcryptjs`, and everything else with Better Auth's scrypt.
5. Rehash to scrypt in an after hook on `/sign-in/email`. Better Auth has no
   built-in rehash.

Do not run the script from Better Auth's Supabase guide as it is (see
[The official guide](#the-official-guide-needs-changes)).

Labels used below:

- **Docs:** the vendor's documentation says it.
- **Source:** read in the source code, which the docs do not spell out.
- **Check:** observed in a local run (see [Local check](#local-check)).
- **Inferred:** my conclusion; not stated anywhere and not observed.

## 1. Reading the hashes from Supabase

- **Docs:** Supabase Auth hashes passwords with bcrypt and stores the hash in
  `auth.users.encrypted_password` ([password security][sb-pw]).
- **Docs:** the `auth` schema is not exposed in the auto-generated API. You can
  view it in the dashboard ([managing user data][sb-data]).
- **Source:** the server marks the field `json:"-"`, so no Auth API response,
  admin user listing included, contains the hash ([user.go][sb-user]). SQL is
  the way to get it.
- **Docs:** a direct database connection is IPv6 unless the project has the
  IPv4 add-on; the shared pooler in session mode works over IPv4
  ([connecting to Postgres][sb-conn]).
- **Inferred:** the dashboard SQL editor or a session-pooler connection can both
  run this query:

```sql
select u.id, lower(u.email) as email, u.encrypted_password,
       u.email_confirmed_at, u.created_at, u.updated_at,
       u.deleted_at, u.banned_until, u.is_sso_user, u.is_anonymous,
       p.name
from auth.users u
left join calculoides.users p on p.id = u.id
order by u.created_at;
```

The output contains password hashes. Keep it out of the repo and out of logs;
a script that reads Supabase and writes Neon directly leaves no file behind.

### What the hashes look like

- **Source:** new Supabase hashes are bcrypt at the default cost, 10. Supabase
  also accepts `$argon2` and `$fbscrypt` hashes, which only exist if someone
  imported users into Supabase ([password.go][sb-crypto]).
- **Source:** Go's bcrypt library writes the `$2a$` prefix
  ([bcrypt.go][go-bcrypt]). **Check:** a Go hash starts with `$2a$10$`.
- **Source:** Supabase rejects passwords over 72 bytes
  ([api/password.go][sb-max]), which is also bcrypt's limit. **Docs:**
  `bcryptjs` truncates at 72 bytes like other bcrypt libraries
  ([bcrypt.js][bcryptjs]), so the limit does not affect the import.
- **Source:** Supabase can optionally encrypt `encrypted_password` at rest
  ([user.go][sb-user], `SetPassword`). **Inferred:** this project does not use
  it. The rehearsal checks the prefix of every hash.

## 2. How Better Auth verifies passwords

- **Docs:** the default is scrypt, and `emailAndPassword.password` accepts your
  own `hash` and `verify` ([email and password][ba-pw]). The Supabase guide
  says to configure bcrypt ([guide][ba-guide-bcrypt]).
- **Source:** `hash` and `verify` are replaced independently
  ([create-context.ts][ba-ctx]).
- **Source:** the default stores `salt:hexkey` and normalizes the password with
  NFKC ([password.ts][ba-crypto], which calls
  [`@better-auth/utils` 0.5.3][ba-utils]).
- **Check:** with the default config, signing in against a bcrypt hash throws
  `Invalid password hash`. It does not return "wrong password".

The guide replaces both functions with bcrypt, so the app would stay on bcrypt
for good. Recommended instead: keep the default `hash` and override only
`verify`.

```ts
import { verifyPassword } from "better-auth/crypto";
import bcrypt from "bcryptjs";

emailAndPassword: {
  enabled: true,
  password: {
    verify: ({ hash, password }) =>
      hash.startsWith("$2")
        ? bcrypt.compare(password, hash)
        : verifyPassword({ hash, password }),
  },
},
```

New sign-ups, resets and password changes then store scrypt, and imported
hashes keep working. Do not normalize the password before `bcrypt.compare`,
because Supabase hashed it as typed (**Inferred** from the absence of
normalization in [password.go][sb-crypto]).

## 3. Where the hashes go

- **Docs:** passwords live in the `account` table with
  `providerId = 'credential'` ([email and password][ba-pw]).
- **Source:** sign-in only finds the account when `providerId` is `credential`
  **and** `accountId` equals the user's `id` ([sign-in.ts][ba-signin]).
- **Source:** sign-in lowercases the typed email before looking it up
  ([sign-in.ts][ba-signin]). **Check:** a user stored as `Ana@Example.com`
  gets 401. Lowercase every email on import. Supabase already lowercases on
  write ([user.go][sb-lower]).

| Better Auth column | Value |
|---|---|
| `user.id` | `auth.users.id` |
| `user.email` | `lower(auth.users.email)` |
| `user.emailVerified` | `auth.users.email_confirmed_at is not null` |
| `user.name` | `calculoides.users.name`, else the part of the email before `@` |
| `user.createdAt`, `user.updatedAt` | the same columns in `auth.users` |
| `account.id` | a new UUID (or leave it to the database default) |
| `account.userId`, `account.accountId` | `user.id` |
| `account.providerId` | `'credential'` |
| `account.password` | `auth.users.encrypted_password`, unchanged |

`name` is required ([get-tables.ts][ba-tables]). The old app calls `signUp`
without user metadata and saves the name only in `calculoides.users`
(`SignupForm.tsx`, `lib/actions/user.ts` in the old repo), so take it from
there.

The old app has no foreign key from `calculoides.users` to `auth.users`, so
the two can disagree:

- An `auth.users` row without a profile is possible, because the old app only
  creates the profile when sign-up returns a session. List these and decide
  whether to import them.
- A profile without an `auth.users` row would own data and be unable to sign
  in. The query above does not return these. Give each one a `user` row and no
  `account`. **Source:** a password reset then creates the credential account
  ([utils/password.ts][ba-reset]).

Whether the app's `users` table merges into Better Auth's `user` table is a
data-model question. Either way the IDs match.

## 4. UUIDs

- **Docs:** `advanced.database.generateId: "uuid"` makes IDs UUIDs and makes
  the CLI generate `uuid` columns. On Postgres the database generates them
  ([database: UUIDs][ba-uuid]).
- **Source:** the generated Drizzle schema uses
  `uuid("id").default(sql`pg_catalog.gen_random_uuid()`)`, and `userId`
  foreign keys are `uuid` too ([generators/drizzle.ts][ba-gen]).
- **Source:** writing through Better Auth's adapter ignores a supplied `id`
  unless the call sets `forceAllowId` ([get-id-field.ts][ba-idfield]). A direct
  Drizzle or SQL insert keeps the IDs as given, so use that for the import.
- **Source:** Better Auth's exported `generateId()` returns 32 letters and
  digits, not a UUID ([id.ts][ba-genid]). Use `crypto.randomUUID()` in the
  script.

## 5. Email-confirmed status

- **Docs:** the guide maps `emailVerified: !!user.email_confirmed_at`
  ([guide][ba-guide-map]). The timestamp itself is dropped; `emailVerified` is
  a boolean.
- **Source:** Supabase refuses a password sign-in while `email_confirmed_at` is
  null ([token.go][sb-token]).
- **Docs and source:** Better Auth only refuses unverified users when
  `emailAndPassword.requireEmailVerification` is set
  ([require email verification][ba-verify], [sign-in.ts][ba-signin]).
- **Inferred:** with that option off, an imported unconfirmed user can sign in
  where Supabase refused them. With it on, they get 403 until they verify.
  Which to choose belongs to the account-flows ticket.

## 6. bcrypt on Vercel

- **Docs:** Vercel's Node.js runtime supports all Node.js APIs
  ([Node.js runtime][vercel-node]).
- **Docs:** `bcryptjs` is pure JavaScript with no dependencies, about 30%
  slower than the native library ([bcrypt.js][bcryptjs]).
- **Inferred:** `bcryptjs` 3.0.3 runs on Vercel, because it is plain
  JavaScript. The guide's `bcrypt` 6.0.0 is a native addon, which the build
  would have to bundle with its binary; I did not test that through Nitro.
  Use `bcryptjs`: each user needs one bcrypt comparison, so speed is
  irrelevant.
- **Check:** `bcryptjs` verified the Go hash under Node 26.15.1 and Bun 1.5.0
  on this machine. This is not a Vercel test.

## 7. Moving hashes to scrypt on login

No rehash option exists in 1.7.31 (**Source:** nothing in the password code or
sign-in route does it, and `verify` receives only the hash and password, not the
user). An after hook can do it ([hooks][ba-hooks]):

```ts
import { createAuthMiddleware } from "better-auth/api";

hooks: {
  after: createAuthMiddleware(async (ctx) => {
    if (ctx.path !== "/sign-in/email") return;
    const session = ctx.context.newSession; // set only on success
    if (!session) return;
    const { internalAdapter, password } = ctx.context;
    const account = await internalAdapter.findCredentialAccount(session.user.id);
    if (!account?.password?.startsWith("$2")) return;
    await internalAdapter.updatePassword(
      session.user.id,
      await password.hash(ctx.body.password),
    );
  }),
},
```

**Check:** a failed sign-in leaves the bcrypt hash, a successful one stores
scrypt, and the next sign-in works.

`internalAdapter` is Better Auth's internal API. Re-run the check when
upgrading. Sessions do not carry over ([guide][ba-guide-top]), so everyone
signs in after the switch. Once no `account.password` starts with `$2`, the
hook, the `verify` override and `bcryptjs` can all be deleted.

## The official guide needs changes

The [Supabase migration guide][ba-guide] is a starting point. For this app:

- **IDs:** it creates account IDs with `generateId()`
  ([line 718][ba-guide-acc]), which a `uuid` column rejects. (**Inferred** from
  the two sources; not run against Postgres.)
- **Names:** it reads names from Supabase metadata, then falls back to the email
  prefix ([getName][ba-guide-map]). This app's names are in `calculoides.users`.
- **Extra columns:** it writes `userMetadata`, `appMetadata`, `invitedAt` and
  `lastSignInAt`, which need `additionalFields` that this app does not want.
- **Which accounts:** it creates a credential account only for users with an
  `email` row in `auth.identities` ([line 716][ba-guide-acc]). Create one for
  every non-empty `encrypted_password` instead.
- **Hashing:** it replaces `hash` as well as `verify`.

## Two side effects for other tickets

- **Password length:** the old app accepts 6 characters; Better Auth's default
  minimum is 8 ([email and password][ba-pw]). **Source and check:** sign-in
  does not enforce the minimum, so 6-character passwords keep working. New and
  reset passwords need 8 unless `minPasswordLength` is lowered.
- **Drizzle 1.0:** **Docs:** Relations v2 needs the adapter from
  `@better-auth/drizzle-adapter/relations-v2` ([Drizzle adapter][ba-drizzle]).
  This belongs to the stack test.

## What the rehearsal must test

On a Neon branch, with the real users:

1. Every `encrypted_password` starts with `$2a$` or `$2b$`, or is empty.
   Count empty, `deleted_at`, `banned_until`, `is_sso_user` and `is_anonymous`
   rows; all are expected to be zero.
2. No two rows to be imported share `lower(email)`, profiles without an auth
   user included. Compare `auth.users.email` with `calculoides.users.email`;
   the auth one is what people sign in with.
3. List auth users without a profile and profiles without an auth user.
4. List users with a null `email_confirmed_at`.
5. The generated Drizzle schema has `uuid` IDs and defaults under the pinned
   Drizzle RC, and the import inserts into it.
6. After import, every `calculoides.users.id` that owns data has the same `id`
   in `user`, and each group's totals match the old app.
7. At least one real user signs in on a **deployed Vercel** preview with their
   current password. Their hash changes to scrypt, and they can sign in again.
8. A wrong password returns 401 on the deployment, not 500.
9. Sign-up, password change and password reset work for an imported user.
10. Sign-in time on the deployment is acceptable (bcrypt at cost 10 in
    JavaScript, then scrypt once).

At the switch, a password changed in Supabase after the export is lost, so the
write freeze has to include the old app's sign-up and password screens.

## Not verified

- Nothing ran against Postgres, Supabase, Neon or Vercel.
- The real users' hash format, confirmation status and orphan rows are unknown.
- The local check used Better Auth's in-memory adapter, not the Drizzle
  adapter, and generated IDs in JavaScript instead of in the database.

## Local check

In `~/Work/tries/2026-12-22-bcrypt-import-check`, `check/run.sh` installs
`better-auth@1.7.31` and `bcryptjs@3.0.3`, hashes made-up passwords with
`golang.org/x/crypto/bcrypt` (the library Supabase Auth uses) and signs in
through Better Auth. Results, the same on Node and Bun:

| Case | Result |
|---|---|
| Default config, bcrypt hash | throws `Invalid password hash` |
| `verify` override, right and wrong password | 200 with the imported UUID; 401 |
| Rehash hook | bcrypt becomes scrypt after a good sign-in only |
| 6-character and non-ASCII passwords | sign in before and after rehash |
| Email stored with capitals | 401 |

[sb-pw]: https://supabase.com/docs/guides/auth/password-security
[sb-data]: https://supabase.com/docs/guides/auth/managing-user-data
[sb-conn]: https://supabase.com/docs/guides/database/connecting-to-postgres
[sb-user]: https://github.com/supabase/auth/blob/2732acc2ae3ded09b71f5964decc631b8a2fe6bb/internal/models/user.go#L409-L431
[sb-lower]: https://github.com/supabase/auth/blob/2732acc2ae3ded09b71f5964decc631b8a2fe6bb/internal/models/user.go#L101
[sb-crypto]: https://github.com/supabase/auth/blob/2732acc2ae3ded09b71f5964decc631b8a2fe6bb/internal/crypto/password.go#L338-L390
[sb-max]: https://github.com/supabase/auth/blob/2732acc2ae3ded09b71f5964decc631b8a2fe6bb/internal/api/password.go#L14
[sb-token]: https://github.com/supabase/auth/blob/2732acc2ae3ded09b71f5964decc631b8a2fe6bb/internal/api/token.go#L212
[go-bcrypt]: https://github.com/golang/crypto/blob/master/bcrypt/bcrypt.go
[ba-pw]: https://github.com/better-auth/better-auth/blob/v1.7.31/docs/content/docs/authentication/email-password.mdx#L430-L500
[ba-verify]: https://github.com/better-auth/better-auth/blob/v1.7.31/docs/content/docs/authentication/email-password.mdx#L165
[ba-guide]: https://better-auth.com/docs/guides/supabase-migration-guide
[ba-guide-top]: https://github.com/better-auth/better-auth/blob/v1.7.31/docs/content/docs/guides/supabase-migration-guide.mdx#L10-L12
[ba-guide-map]: https://github.com/better-auth/better-auth/blob/v1.7.31/docs/content/docs/guides/supabase-migration-guide.mdx#L598-L666
[ba-guide-acc]: https://github.com/better-auth/better-auth/blob/v1.7.31/docs/content/docs/guides/supabase-migration-guide.mdx#L714-L727
[ba-guide-bcrypt]: https://github.com/better-auth/better-auth/blob/v1.7.31/docs/content/docs/guides/supabase-migration-guide.mdx#L969-L1008
[ba-ctx]: https://github.com/better-auth/better-auth/blob/v1.7.31/packages/better-auth/src/context/create-context.ts#L375-L382
[ba-crypto]: https://github.com/better-auth/better-auth/blob/v1.7.31/packages/better-auth/src/crypto/password.ts
[ba-utils]: https://unpkg.com/@better-auth/utils@0.5.3/dist/password.node.mjs
[ba-signin]: https://github.com/better-auth/better-auth/blob/v1.7.31/packages/better-auth/src/api/routes/sign-in.ts#L538-L615
[ba-reset]: https://github.com/better-auth/better-auth/blob/v1.7.31/packages/better-auth/src/utils/password.ts#L40-L64
[ba-tables]: https://github.com/better-auth/better-auth/blob/v1.7.31/packages/core/src/db/get-tables.ts#L202-L222
[ba-uuid]: https://github.com/better-auth/better-auth/blob/v1.7.31/docs/content/docs/concepts/database.mdx#L821-L828
[ba-gen]: https://github.com/better-auth/better-auth/blob/v1.7.31/packages/cli/src/generators/drizzle.ts#L131-L240
[ba-idfield]: https://github.com/better-auth/better-auth/blob/v1.7.31/packages/core/src/db/adapter/get-id-field.ts#L94-L195
[ba-genid]: https://github.com/better-auth/better-auth/blob/v1.7.31/packages/core/src/utils/id.ts
[ba-hooks]: https://github.com/better-auth/better-auth/blob/v1.7.31/docs/content/docs/concepts/hooks.mdx#L68-L97
[ba-drizzle]: https://github.com/better-auth/better-auth/blob/v1.7.31/docs/content/docs/adapters/drizzle.mdx#L256
[vercel-node]: https://vercel.com/docs/functions/runtimes/node-js
[bcryptjs]: https://github.com/dcodeIO/bcrypt.js#readme
