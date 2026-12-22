# Neon backups, Postgres driver and receipt storage

Type: research
Label: wayfinder:research
Status: resolved

## Question

Three facts that later decisions wait on:

1. Which backups and restore window does Neon's free plan give, what are its limits, and what would a free extra backup look like?
2. Which Postgres driver should Node functions on Vercel use with Neon and Drizzle 1.0 RC, given that the app needs interactive transactions and Better Auth uses the same database?
3. Is there a free tier that can store receipt photos and PDFs privately for one household, and how much would it add to the build (new account, SDK, upload path, access control, deletion)?

## Answer

Full findings: `git show research/neon-driver-receipt-storage:docs/research/neon-driver-receipt-storage.md`.

1. **Backups:** Neon Free restores to any point in the last 6 hours (up to 1 GB of history) and keeps one manual snapshot, with no schedule. That is not enough alone. A free extra is a daily `pg_dump` from Tomas's machine with a systemd timer, using the direct connection string. **Tomas decided against it on 2026-12-22: no backups beyond Neon's own for now.**
2. **Driver:** `drizzle-orm/node-postgres` with one shared `pg` `Pool`, Vercel's `attachDatabasePool`, the pooled connection string and Fluid compute on. `neon-http` has no interactive transactions.
   - Use `drizzle({ client: pool })`. In rc.6, `drizzle(pool)` silently ignores the pool.
   - Import Better Auth's adapter from `@better-auth/drizzle-adapter/relations-v2`, and set `transaction: true`, which is off by default.
3. **Receipts:** a free, private option exists. The simplest is a `bytea` table in the same Neon database with a size cap: no new account, SDK or secret, and the daily dump includes the files. It shares the 1 GB database limit, and uploads stop at 4.5 MB.
   - Runner-up: Neon Object Storage, 5 GB free without a card. It adds an SDK, presigned uploads, file deletion and a separate backup.
   - Rejected: Vercel Blob (locks for 30 days over 1 GB) and Cloudflare R2 (new account, probably a card, bills past the limit).

**Tested** with Better Auth 1.7.31, Drizzle rc.6 and `pg` against a local PGlite database: sign-up, sign-in and session. Script: `/home/tomas/Work/tries/2026-12-22-research-neon-driver-receipts/adapter-check/check.ts`.

**Not tested:** anything on Neon or Vercel, including `attachDatabasePool` under Nitro and cold starts. Also unknown: whether Neon charges for storing the one free snapshot.
