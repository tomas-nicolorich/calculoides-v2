# Stack test on Vercel and Neon

Type: task
Label: wayfinder:task
Status: open

## Question

Do TanStack Start, Nitro, Drizzle 1.0 RC, Better Auth and Neon work together when deployed to Vercel with Node functions?

Build a throwaway app in `~/Work/tries` with the versions pinned in the brief: sign up, log in, create a group inside a database transaction, and read it back. Deploy it to Vercel.

Tomas creates the Neon project and connects Vercel. Give him an exact checklist.

Record what worked, what needed a workaround, the Postgres driver used, and the response time when Neon has been asleep. Use the driver setup from [Neon backups, Postgres driver and receipt storage](02-neon-driver-receipt-storage.md), and check that `attachDatabasePool` works under Nitro. Put the Neon project and the Vercel functions in the same region: Frankfurt and `fra1`, if Tomas confirms the household is in Europe. Vercel's default is `iad1`, in the US.

Also test two points from [Importing Supabase passwords into Better Auth](03-password-import.md): Drizzle 1.0 relations need `@better-auth/drizzle-adapter/relations-v2`, and `bcryptjs` has to run in a deployed function.
