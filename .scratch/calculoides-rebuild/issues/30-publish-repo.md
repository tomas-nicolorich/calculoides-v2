# Publish the repo

Type: build
Status: claimed
Blocked by: 29

Build step 1. Details: [Tests and CI](27-tests-ci.md), points 13 to 16.

## What to build

The repo is public on GitHub, and nothing reaches `main` without a pull request that passes `bun run check`.

An agent does the scan and writes the workflow. Tomas creates the repo and approves the first push.

## Acceptance criteria

- [x] Just before the first push, an agent scans the whole history of every branch to be pushed. It finds no secrets, no real data and no Users' emails.
- [x] Tomas approves the push. `main` and the `research/*` branches are public.
- [ ] The first pull request adds a GitHub workflow that runs `bun run check`, including the database tests and the browser journeys.
- [ ] After that pull request passes, `main` refuses direct pushes, and pull requests can't be merged until the check passes. Both are tried once.
- [ ] GitHub blocks a push that contains a known kind of key. This is tried with a made-up key on a throwaway branch.

## Comments

### Published (2026-12-23)

- **Scan:** Gitleaks found no secrets in the 72 commits on all branches. A search for emails, names, IDs and private addresses found two things, below.
- **Accepted by Tomas:** the commit author's email is public, as it already is in the old repo. [Migration, switch and rollback](18-migration-switch.md) and the map keep their counts from the live database, which name nobody.
