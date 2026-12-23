# App skeleton and checks

Type: build
Status: ready-for-agent
Blocked by: none

Build step 1. Spec: "Stack", "Modules" and "Testing Decisions" in [the spec](../spec.md). Details: [Stack test](01-stack-test.md), [Oxlint exception list](09-oxlint-exceptions.md), [Tests and CI](27-tests-ci.md).

## What to build

A developer clones the repo, starts the app with one command and sees a page that reads from a local Postgres 19 container. One command runs every check, and every commit runs the quick ones. The stack test in `~/Work/tries/2026-12-22-calculoides-stack-test` is a working reference for the versions and settings.

## Acceptance criteria

- [ ] The app starts locally and shows a page that has read from a Postgres 19 container. Drizzle migrations create the database, and a seed command exists.
- [ ] Node is pinned to 26, exact versions are pinned for release candidates, and the app uses the shared connection pool as the spec describes.
- [ ] One settings module reads environment variables, and the app refuses to start without a required one.
- [ ] Oxlint starts from the config in `assets/`, with type-aware rules on. Generated files are ignored, and only the settings module may read the environment.
- [ ] Oxfmt, the type check and Fallow run on the whole project. Fallow blocks unused code, duplicated blocks, crossed module boundaries, excess complexity, and a second file that reads today's date or rounds money.
- [ ] A Fallow exception without a reason fails, and so does one that is no longer needed. This is shown with a deliberate example that is then removed.
- [ ] `bun run check` runs the quick checks, one test of a pure function, one test on the Postgres container, the build, and one Chromium test against the production build.
- [ ] A commit with a lint, format, type or Fallow error is refused, and the hook rewrites no files.
- [ ] The time each quick check takes is written down in a comment on this ticket.
