# Calculoides

A shared expense and budget app for household groups. See [the glossary](GLOSSARY.md).

## Start

You need Bun, Node 26 and Docker (or Podman with the `docker` command).

```sh
bun install
bun run dev        # http://localhost:3000, with Postgres 19 in a container
bun run db:seed    # optional made-up data
```

After `bun run db:seed`, log in as `ada@example.com` with the password `local-password`. That User owns two made-up Groups. "Example flat" has categories, Expenses in this month and the last, an archived month before those, a month without records before that, Transfers and three Savings Goals. The seed runs only against the local database.

While Tailscale is running, `bun run dev` also shares the app with your tailnet and prints its address. Sharing ends when you stop it. Email links still point to `localhost`, so open them on this machine.

Nothing is emailed on your machine: each link is printed in the terminal of `bun run dev`, and the whole email is saved in `.emails/`. `bun run email:preview` shows the email templates on port 3001. The local addresses and made-up secrets are in `local.env` and `local-app.env`.

## Check

```sh
bunx playwright install chromium   # once
bun run check:quick                # format, lint, types, Fallow; also runs on each commit
bun run check                      # plus tests, build and the browser tests
```

Every failed test is kept in `.check/failures.log`, so one that fails only sometimes can still be found after the next run.

After changing `src/database/schema.ts`, run `bun run db:generate`.

`bun run shots /expenses /login` builds the app and takes pictures of those pages with the made-up data, on desktop and phone, light and dark. A Group's page opens the seeded "Example flat".

- `--click "New Category"` presses a button first, and can be repeated.
- `--out <folder>` says where the pictures go.
- `--no-build` uses the last build.

`main` takes changes only through pull requests, and GitHub runs the same checks as `bun run check` on each one, split into parallel jobs. Commit messages, merges included, follow [Conventional Commits](https://www.conventionalcommits.org). Merging deploys nothing.

## Import from the old app

```sh
bun run import     # [answers file], import-answers.json if left out
```

It copies Users with their passwords, Groups, Budget Categories and Savings Goals from the old app's database into an empty, migrated new one. No Expense or Transfer moves. Git ignores both files it reads:

- `.env.import` holds `OLD_DATABASE_URL` and `NEW_DATABASE_URL`, both direct rather than pooled. A remote address needs `sslmode=verify-full`, and `sslrootcert=<file>` when its certificate isn't from a public authority.
- `import-answers.json` names the Demo Group, which stays behind, and says who each restricted category is for.

Without a complete answers file it writes nothing, and prints the Groups, the restricted categories with a suggestion for each, and the file to write.

Right after it, compare the two databases. Do it before anyone logs in, because a first login stores that password anew, and in the same month, or the comparison stops:

```sh
bun run compare    # [answers file], the same one
```

It only reads, from the same two addresses. It lists what the import skipped and every difference, and its last line is `PASS` or `STOP`. The switch goes on only after a `PASS`, and `bun run compare` exits with code 0 only then.

## Deploy

```sh
bun run deploy
```

It needs a clean `main` that matches GitHub, a logged-in Vercel CLI and an unlocked vault. It runs the check, migrates production, deploys, and looks at the live app. If the live app is wrong, it prints how to return to the previous version. [First deploy](docs/first-deploy.md) lists what has to exist before the first one.

An app with a Resend key must be told who may be emailed in `EMAIL_RECIPIENTS`, or it doesn't start. `bun run deploy` sets `everyone` on what it deploys, so production needs no setting. The [rehearsal](docs/rehearsal.md) sets one address, and every email to anyone else goes to the log.

`vercel deploy` uploads the folder it runs in without reading `.gitignore`, so `.vercelignore` keeps local files, such as `.env.import`, off Vercel.
