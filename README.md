# Calculoides

A shared expense and budget app for household groups. See [the glossary](GLOSSARY.md).

## Start

You need Bun, Node 26 and Docker (or Podman with the `docker` command).

```sh
bun install
bun run dev        # http://localhost:3000, with Postgres 19 in a container
bun run db:seed    # optional made-up data
```

## Check

```sh
bunx playwright install chromium   # once
bun run check:quick                # format, lint, types, Fallow; also runs on each commit
bun run check                      # plus tests, build and the browser test
```

After changing `src/database/schema.ts`, run `bun run db:generate`.
