# App skeleton and checks

Type: build
Status: resolved
Blocked by: none

Build step 1. Spec: "Stack", "Modules" and "Testing Decisions" in [the spec](../spec.md). Details: [Stack test](01-stack-test.md), [Oxlint exception list](09-oxlint-exceptions.md), [Tests and CI](27-tests-ci.md).

## What to build

A developer clones the repo, starts the app with one command and sees a page that reads from a local Postgres 19 container. One command runs every check, and every commit runs the quick ones. The stack test in `~/Work/tries/2026-12-22-calculoides-stack-test` is a working reference for the versions and settings.

## Acceptance criteria

- [x] The app starts locally and shows a page that has read from a Postgres 19 container. Drizzle migrations create the database, and a seed command exists.
- [x] Node is pinned to 26, exact versions are pinned for release candidates, and the app uses the shared connection pool as the spec describes.
- [x] One settings module reads environment variables, and the app refuses to start without a required one.
- [x] Oxlint starts from the config in `assets/`, with type-aware rules on. Generated files are ignored, and only the settings module may read the environment.
- [x] Oxfmt, the type check and Fallow run on the whole project. Fallow blocks unused code, duplicated blocks, crossed module boundaries, excess complexity, and a second file that reads today's date or rounds money.
- [x] A Fallow exception without a reason fails, and so does one that is no longer needed. This is shown with a deliberate example that is then removed. Tomas changed this on 2026-12-23: complexity exceptions go only in Fallow's config file, and review checks their reasons.
- [x] `bun run check` runs the quick checks, one test of a pure function, one test on the Postgres container, the build, and one Chromium test against the production build.
- [x] A commit with a lint, format, type or Fallow error is refused, and the hook rewrites no files.
- [x] The time each quick check takes is written down in a comment on this ticket.

## Comments

### Check times (2026-12-23)

31 files, Intel i3-1215U, three runs each.

| Check | Seconds |
|---|---|
| Oxfmt (`check:format`) | 0.08 to 0.11 |
| Oxlint, type-aware (`check:lint`) | 0.70 |
| Type check (`check:types`) | 0.47 to 0.53 |
| Fallow (`check:fallow`) | 0.49 to 0.50 |
| All four (`check:quick`) | 1.8 to 1.9 |
| Commit hook | 1.8 to 1.9 |
| `bun run check`, one run | 6.9 |

### Fallow exceptions

Tried with deliberate examples in Fallow 3.59.1, then removed:

| Exception | Without a reason | No longer needed |
|---|---|---|
| Project ban (`policy-violation`) | fails | fails |
| Duplication (`code-duplication`) | not tried | fails |
| Complexity (`complexity`) | fails | **passes** |

Fallow never reports an unneeded `complexity` comment. So, as Tomas decided, complexity exceptions go only in `health.thresholdOverrides` in `.fallowrc.jsonc`, and Oxlint refuses the comments. Tried with deliberate examples on a copy of the project:

- An entry that is needed passes. It fails once the function is simple again or gone.
- An entry without a `reason` passes, so review has to ask for it.
- Oxlint refuses comments that name `complexity` first or name no check. Fallow refuses a comment without a reason.
- **Limit:** a comment that lists `complexity` after another check (`code-duplication, complexity`) still works and is never reported. Review has to catch it.

Rejected: a script that reruns Fallow without the comments, because we would have to maintain it.

### Other limits found

- Fallow applies the project bans only to files that something imports. An unimported file still fails as unused.
- `createServerFn` can't be called outside TanStack Start's server, so the database test calls the function behind it (`src/server/groups.ts`), not the wrapper (`groups.functions.ts`).
