# Neon backups, Postgres driver and receipt storage

Researched 2026-12-22 for ticket 02. Sources are official docs, the npm
packages and the Postgres docs. Nothing was deployed. One local script checked
Better Auth and `pg` against an in-process Postgres (see section 2).

## Short answers

1. **Backups.** Neon Free restores to any point in the last 6 hours (history
   capped at 1 GB) and keeps 1 manual snapshot, with no schedules. Add a daily
   `pg_dump` from your own machine with a systemd timer: free, no new account.
2. **Driver.** Use `drizzle-orm/node-postgres` (`pg`) with a module-level `Pool`,
   `attachDatabasePool` and Neon's pooled connection string. Keep Fluid compute
   on. It gives interactive transactions, and Better Auth works with it through
   `@better-auth/drizzle-adapter/relations-v2`.
3. **Receipts.** Yes, free and private. The option that adds least is a `bytea`
   table in the Neon database you already have, with a size cap in the app. Neon
   Object Storage (5 GB free, no card) is the runner-up and adds noticeably more.

## 1. Backups and restore on Neon Free

### What the free plan gives

| Feature | Free plan |
|---|---|
| Point-in-time ("instant") restore | 6 hours, capped at 1 GB of history ([history window](https://neon.com/docs/postgres/backup-restore/history-window)) |
| Manual snapshots | 1 per project ([plans](https://neon.com/docs/introduction/plans)) |
| Scheduled snapshots | None; paid plans only ([plans](https://neon.com/docs/introduction/plans)) |

- A restore overwrites the whole branch with its earlier state. Neon keeps the
  state from before the restore in an automatic backup branch
  ([instant restore](https://neon.com/docs/postgres/backup-restore/branch-restore)).
- You can create a manual snapshot only on a root branch, and it stays until you
  delete it unless you give it an expiry
  ([backup and restore](https://neon.com/docs/guides/backup-restore)).
- Instant restore leaves Neon Object Storage untouched
  ([reset from parent](https://neon.com/docs/guides/reset-from-parent)).

A mistake noticed the next morning is outside the 6-hour window.

### Limits

Per project ([pricing](https://neon.com/pricing),
[plans](https://neon.com/docs/introduction/plans)):

- 100 compute-hours a month. Compute sleeps after 5 idle minutes and wakes on
  the next query. Neon does not pause idle free projects.
- 1 GB of Postgres storage. Past it, inserts, updates **and deletes** fail until
  you free space or upgrade.
- 5 GB of egress a month, shared by Postgres, Object Storage and Functions. Past
  it, Neon suspends the project's compute until the next month, and `pg_dump`
  fails too.
- 10 branches. No payment card needed.

### A free extra backup

Run `pg_dump -Fc` once a day and keep the files off Neon.

- Use the direct (unpooled) connection string, and a `pg_dump` whose version
  matches the server's Postgres version
  ([Neon: pg_dump](https://neon.com/docs/manage/backup-pg-dump)).
- **Recommended:** a systemd user timer on your computer. `Persistent=true` runs
  a missed job when the timer next starts
  ([systemd.timer](https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html)).
  The cost: no backup while the computer is off.
- **Alternative:** a scheduled GitHub Actions job. It runs without your computer
  but needs a GitHub remote, which the brief rules out for now. A free account
  gets 2,000 minutes a month and 500 MB of artifact storage
  ([quotas](https://github.com/github/docs/blob/main/data/reusables/billing/actions-included-quotas.md)),
  and artifacts expire after 90 days by default
  ([retention](https://docs.github.com/en/organizations/managing-organization-settings/configuring-the-retention-period-for-github-actions-artifacts-and-logs-in-your-organization)).
  Neon's own automation guide uses GitHub Actions with AWS S3
  ([guide](https://neon.com/docs/manage/backup-pg-dump-automate)).

The dump holds password hashes, so keep it private. Rehearse `pg_restore` once
into a spare Neon branch before relying on it.

## 2. Postgres driver

### What Drizzle 1.0.0-rc.6 offers for Neon

| Import | Transport | Interactive transactions |
|---|---|---|
| `drizzle-orm/node-postgres` (`pg`) | TCP | Yes ([source](https://unpkg.com/drizzle-orm@1.0.0-rc.6/node-postgres/session.js)) |
| `drizzle-orm/postgres-js` (`postgres`) | TCP | Yes ([source](https://unpkg.com/drizzle-orm@1.0.0-rc.6/postgres-js/session.js)) |
| `drizzle-orm/neon-serverless` | WebSocket | Yes ([source](https://unpkg.com/drizzle-orm@1.0.0-rc.6/neon-serverless/session.js)) |
| `drizzle-orm/neon-http` | HTTP | **No**: throws `No transactions support in neon-http driver` ([source](https://unpkg.com/drizzle-orm@1.0.0-rc.6/neon-http/session.js)) |
| `drizzle-orm/postgres`, `/postgres/neon-ws`, `/postgres/neon-http` | Drizzle's own client over TCP, WebSocket or HTTP | TCP and WebSocket only ([Drizzle: Neon](https://orm.drizzle.team/docs/connect-neon)) |

The last row is a driver that moved into `drizzle-orm` in rc.6, released
2026-11-20 ([release notes](https://github.com/drizzle-team/drizzle-orm/releases/tag/v1.0.0-rc.6)).
It is too new to add to an already pre-1.0 stack, and `attachDatabasePool` does
not list it as a supported pool.

### With Fluid compute (recommended)

Fluid compute is on by default for new Vercel projects
([Fluid](https://vercel.com/docs/fluid-compute)). Neon recommends `pg` with a
pool and `attachDatabasePool`
([Neon on Vercel](https://neon.com/docs/guides/vercel-connection-methods)), and
Vercel documents the same pattern. `attachDatabasePool` closes idle connections
before Vercel suspends the instance
([`@vercel/functions`](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package)).

```ts
import { attachDatabasePool } from '@vercel/functions';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL }); // -pooler host
attachDatabasePool(pool);
export const db = drizzle({ client: pool, relations });
```

- Write `drizzle({ client: pool })`. In rc.6, `drizzle(pool)` reads the pool as a
  config object and builds a second, unconfigured one
  ([source](https://unpkg.com/drizzle-orm@1.0.0-rc.6/node-postgres/driver.js);
  the local script confirmed `$client !== pool`). Some Neon docs still show the
  0.45 form.
- Neon's pooler runs PgBouncer in transaction mode. A transaction keeps one
  server connection, but `SET` and session-level advisory locks do not work
  across transactions
  ([pooling](https://neon.com/docs/connect/connection-pooling)).
- Run Drizzle Kit migrations over the direct connection string
  ([choosing a connection](https://neon.com/docs/connect/choose-connection)).

### Without Fluid compute

Neon recommends its serverless driver for classic serverless: HTTP for single
queries and WebSocket for transactions
([Neon on Vercel](https://neon.com/docs/guides/vercel-connection-methods)). This
app needs transactions, so that means `neon-serverless`. Node 22 and later need
no `ws` package
([serverless driver](https://neon.com/docs/serverless/serverless-driver)). Where
WebSockets cannot outlive a request, Neon says to open and close the `Pool`
inside each handler (same page).

I would still not design for this case:

- Fluid is the default, and Neon measured warm pooled TCP, HTTP and WebSocket
  queries within about 70 ms of each other
  ([Neon on Vercel](https://neon.com/docs/guides/vercel-connection-methods)).
- A per-request pool is awkward with Better Auth, which takes `db` when you
  configure it (my inference).
- `pg` should keep working without Fluid, because `attachDatabasePool` holds the
  invocation open with `waitUntil` until idle connections close
  ([source](https://unpkg.com/@vercel/functions@4.0.7/db-connections/index.js)).
  The price is longer billed invocations. This is read from the code, not tested.

### Transactions that read, decide and write

A transaction alone does not stop two requests from reading the same row and
both writing: Postgres defaults to Read Committed. Lock the rows with
`SELECT ... FOR UPDATE`, or use `serializable` and retry on failure
([isolation levels](https://www.postgresql.org/docs/current/transaction-iso.html)).

### Better Auth

It works. A local script ran `better-auth` 1.7.31, the Relations v2 adapter,
`drizzle-orm` 1.0.0-rc.6 and `pg` 8.23.1 against PGlite over TCP (not Neon).
Sign-up, sign-in and `getSession` passed with `transaction: true`, with joins
off and on. The script is
`/home/tomas/Work/tries/2026-12-22-research-neon-driver-receipts/adapter-check/check.ts`.

- `better-auth` 1.7.31 and its Drizzle adapter accept `drizzle-orm`
  `>=1.0.0-rc.1 <2.0.0`
  ([package.json](https://unpkg.com/@better-auth/drizzle-adapter@1.7.31/package.json)).
- The usual import, `better-auth/adapters/drizzle`, is the Relations v1 adapter
  ([source](https://unpkg.com/better-auth@1.7.31/dist/adapters/drizzle-adapter/index.mjs)).
  For Drizzle 1.0, add `@better-auth/drizzle-adapter` as a dependency and import
  `@better-auth/drizzle-adapter/relations-v2`
  ([Better Auth: Drizzle](https://better-auth.com/docs/adapters/drizzle)).
  With the v1 import, the same script passed with joins off and failed with joins
  on: `Unknown relational filter field: "queryChunks"`.
- Set `transaction: true`. It is off by default, and without it multi-step auth
  writes run one by one
  ([source](https://unpkg.com/@better-auth/drizzle-adapter@1.7.31/dist/relations-v2/index.mjs)).
- A rc.6 bug that broke joined queries
  ([#12927](https://github.com/better-auth/better-auth/issues/12927)) is fixed,
  and 1.7.31 contains the fix.
- Open: the schema generator emits duplicate unique indexes
  ([#12991](https://github.com/better-auth/better-auth/issues/12991)). Check the
  generated schema when doing the data model.

## 3. Receipt storage

### Options

| | `bytea` in Neon Postgres | Neon Object Storage | Vercel Blob (private) | Cloudflare R2 |
|---|---|---|---|---|
| Free allowance | Shares the 1 GB database | 5 GB per project; 5 GB egress shared with the database | 1 GB, 10 GB transfer, 10,000 reads, 2,000 writes a month | 10 GB, 1M writes, 10M reads a month; free egress |
| New account | No | No | No | Yes |
| Payment card | No | No | Not documented | Yes, as far as the docs imply |
| At the limit | All database writes fail | Egress: database suspended too. Storage full: not documented | Blob locked for 30 days, no charge | Billed, with no hard cap |
| New SDK | None | AWS S3 SDK or `files-sdk` | `@vercel/blob` | AWS S3 SDK |
| New secrets | None | 4 variables | Store ID or token | 4 variables, plus CORS |

Sources: [Neon pricing](https://neon.com/pricing) and
[plans](https://neon.com/docs/introduction/plans);
[Neon storage](https://neon.com/docs/storage/overview);
[Blob pricing](https://vercel.com/docs/vercel-blob/usage-and-pricing);
[R2 pricing](https://developers.cloudflare.com/r2/pricing/).

Supabase Storage (1 GB free) is out because free projects pause after a week of
inactivity ([Supabase pricing](https://supabase.com/pricing)).

### What each adds to the build

All four need an attachments table, a group-membership check on upload, view and
delete, and a size and type limit.

**`bytea` in Postgres** (Drizzle rc.6 has a
[`bytea` column](https://unpkg.com/drizzle-orm@1.0.0-rc.6/pg-core/columns/bytea.js)):

- Upload: one server route receives the file and inserts it. Vercel accepts
  request bodies up to 4.5 MB (20 MiB is in beta)
  ([limits](https://vercel.com/docs/functions/limitations)), so shrink photos in
  the browser and reject larger PDFs.
- Access: the same query checks membership and returns the bytes.
- Deletion: a foreign key with `ON DELETE CASCADE` covers every delete path.
- Backups: `pg_dump` and instant restore include receipts.
- Risk: receipts share the 1 GB with the app, and a full database blocks deletes
  as well. Cap receipts in the app well below it, for example at 500 MB.

Assuming 30 receipts a month at 300 KB each, that is about 108 MB a year, so a
500 MB cap lasts over 4 years. Both numbers are my assumptions.

**Neon Object Storage:**

- Account: none. Enable a private bucket. The Vercel-managed integration adds the
  `AWS_*` variables to each deployment, per branch
  ([changelog](https://neon.com/docs/changelog/2026-12-04)).
- Upload: the server presigns, the browser uploads directly, and a second call
  confirms ([pattern](https://neon.com/docs/storage/user-files)).
- Access: your route checks the row, then redirects to a short-lived presigned
  URL (same page).
- Deletion: the app deletes each object on every delete path (expense, "delete
  all", group). Lifecycle rules are stored but never run
  ([S3 compatibility](https://neon.com/docs/storage/s3-compatibility)), so
  abandoned uploads need your own cleanup.
- Backups: `pg_dump` misses the files, and instant restore does not bring them
  back ([reset from parent](https://neon.com/docs/guides/reset-from-parent)).
- Constraint: only in Ohio, N. Virginia, Frankfurt and Singapore
  ([limits](https://neon.com/docs/storage/overview)). Generally available since
  September 2026 ([changelog](https://neon.com/docs/changelog/2026-09-18)).

**Vercel Blob:**

- Same shape as Neon Object Storage with one package: private store, server or
  direct browser upload, then stream through your route or issue a signed URL
  ([private storage](https://vercel.com/docs/vercel-blob/private-storage),
  [signed URLs](https://vercel.com/docs/vercel-blob/vercel-signed-urls)).
- The upload-completed callback cannot reach `localhost` without a tunnel
  ([client uploads](https://vercel.com/docs/vercel-blob/client-upload)).
- Stores do not branch with the database, unlike Neon's buckets.

**Cloudflare R2:**

- A second provider with its own account and an R2 subscription bought through a
  checkout ([get started](https://developers.cloudflare.com/r2/get-started/)).
  Cloudflare requires a payment method to purchase products
  ([billing profile](https://developers.cloudflare.com/billing/create-billing-profile/)).
- Budget alerts do not block usage
  ([alerts](https://developers.cloudflare.com/billing/manage/budget-alerts/)),
  and spending limits cover only Workers and Durable Objects
  ([spend management](https://developers.cloudflare.com/billing/manage/spend-management/)).
- Presigned URLs cover GET, PUT, HEAD and DELETE
  ([presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)).

### Recommendation

Keep receipts with `bytea`, in their own table so expense queries never load the
file. It adds two routes and one table, with no new vendor, SDK, secret, cleanup
job or separate backup. That fits the rule of dropping receipts at the first
sign of complication.

Pick Neon Object Storage instead if receipts must be larger than about 4 MB or
could approach hundreds of megabytes. Skip R2 (card and billing risk). Vercel
Blob has the smallest free allowance of the three object stores and locks for 30
days when exceeded.

## For the stack test

- Create the Neon project in Frankfurt (`aws-eu-central-1`) if the household is
  in Europe. That keeps Object Storage available as a later option.
- Set the Vercel function region next to it (`fra1`). New projects default to
  `iad1` ([regions](https://vercel.com/docs/functions/configuring-functions/region)).

## Not verified

- Nothing ran on Neon or Vercel. TanStack Start, Nitro, `pg`,
  `attachDatabasePool`, Drizzle rc.6 and Better Auth together there is for the
  stack test.
- Whether `attachDatabasePool` takes effect under Nitro. It does nothing unless
  `VERCEL_URL` and `VERCEL_REGION` are set
  ([source](https://unpkg.com/@vercel/functions@4.0.7/db-connections/index.js)).
- Whether Vercel Hobby ever asks for a card. I found no statement either way.
- Whether R2's free checkout strictly requires a card. No page I read says so for
  the free tier specifically.
- What Neon Object Storage does when the free 5 GB is full.
- Whether Neon bills the free manual snapshot's storage. Its pricing page lists
  $0.09/GB-month for snapshots, and the free plan has no card on file.
- Cold-start latency after Neon sleeps. The stack test measures it.
