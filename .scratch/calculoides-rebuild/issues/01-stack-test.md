# Stack test on Vercel and Neon

Type: task
Label: wayfinder:task
Status: resolved

## Question

Do TanStack Start, Nitro, Drizzle 1.0 RC, Better Auth and Neon work together when deployed to Vercel with Node functions?

Build a throwaway app in `~/Work/tries` with the versions pinned in the brief: sign up, log in, create a group inside a database transaction, and read it back. Deploy it to Vercel.

Tomas creates the Neon project and connects Vercel. Give him an exact checklist.

Record what worked, what needed a workaround, the Postgres driver used, and the response time when Neon has been asleep. Use the driver setup from [Neon backups, Postgres driver and receipt storage](02-neon-driver-receipt-storage.md), and check that `attachDatabasePool` works under Nitro. Put the Neon project and the Vercel functions in the same region: Frankfurt and `fra1`, if Tomas confirms the household is in Europe. Vercel's default is `iad1`, in the US.

Also test two points from [Importing Supabase passwords into Better Auth](03-password-import.md): Drizzle 1.0 relations need `@better-auth/drizzle-adapter/relations-v2`, and `bcryptjs` has to run in a deployed function.

## Answer

Yes. Tested on 2026-12-22 on Vercel (`fra1`, Node 26.15.1) and Neon (Frankfurt, Postgres 19.0), with the versions pinned in the brief. All 15 end-to-end checks pass: sign-up with a UUID, sign-in and sign-out, a group created in a transaction and read back, rollback, a server-rendered page, and 10 parallel requests.

**Versions:** Tomas chose the latest releases whenever possible, the LTS line where one exists: Postgres 19 and Node 26.

**Driver:** `drizzle-orm/node-postgres` with one shared `pg` `Pool` on the pooled connection string. `drizzle-kit migrate` uses the direct one.

**`attachDatabasePool` under Nitro:** it builds and runs without errors, and after 30 idle seconds the same function instance had closed its connection. The test did not isolate this from `pg`'s own idle timeout.

**Passwords:** `bcryptjs` runs in the deployed function (110 ms per hash). A bcrypt hash signs in and becomes scrypt at that login. The adapter from `relations-v2` works.

**Response times**, measured from Tomas's machine:

| Case | Total | Connecting to Postgres |
|---|---|---|
| Everything warm | about 0.13 s | 0 ms |
| Neon awake, new connection | 0.18 s | 32 ms |
| Neon asleep, 2 samples | 0.83 s and 0.90 s | 629 and 706 ms |

The function was already running in both sleep samples. A request that wakes the function and Neon together was not measured and will take longer.

**Settings the real app needs:**

- `engines.node: "26.x"` in `package.json`. Without it, Nitro picks Vercel's beta Bun runtime when Bun runs the build (read from Nitro's code).
- `"regions": ["fra1"]` in `vercel.json`, because Vercel's default is in the US.
- `sslmode=verify-full` in the connection strings. Neon gives `require`, which `pg` treats as `verify-full` today and will weaken in version 9. Not tested with `verify-full` written out.
- `defaultRandom()` on the UUID id columns, as in the test app.

Nothing needed a workaround beyond these settings.

**Test app:** `/home/tomas/Work/tries/2026-12-22-calculoides-stack-test`, deployed at <https://calculoides-stack-test.vercel.app>. Rerun the checks with `bun scripts/check.ts <url>`. The Neon and Vercel projects are both named `calculoides-stack-test`, hold only made-up data, and can be deleted.
