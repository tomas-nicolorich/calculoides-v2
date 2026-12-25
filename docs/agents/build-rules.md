# Build rules

For every agent that builds a ticket or fixes review findings. The orchestrator's prompt names the ticket, the integration branch and the notes folder for the build step.

## Before you write code

1. Work only in your own worktree. Check that it contains the integration branch: `git merge-base --is-ancestor <integration branch> HEAD`. If it doesn't, and it is clean with no commits of yours, run `git switch -C ticket/<NN>-<slug> <integration branch>`. `git reset --hard` is blocked.
2. Link `node_modules` from the main checkout. If you think the ticket needs a new dependency, stop and report.
3. Read, in this order: your ticket, the spec sections it names, the tickets it links, the notes folder, `GLOSSARY.md`, and the "For later tickets" comments of the tickets yours builds on.

## While you build

4. Call the Skill tool with `mattpocock-skills:tdd` and build test-first, at the seams in the spec's "Testing Decisions". Every new action gets a row in the permissions table: a `test/*-rows.ts` file, which a `src/server/permissions-*.db.test.ts` tries.
5. Every write to a month goes through `writeToPeriods`, with the permission checked inside it, including that the User is still a current Member.
6. Reuse and extend what earlier tickets built. Keep every lint rule, Fallow rule and test as strict as it is.
7. Look at the result with `bun run shots <page>`, which takes desktop and phone pictures in light and dark. `--click "<button>"` opens a dialog first. Keep the pictures out of the repo.
8. The scripts load `local.env` and `local-app.env` for you, and a hook blocks printing them. Pushing, pull requests and production belong to the orchestrator and Tomas.

## Checks

9. Other agents share this machine. While you work, run `bun run check:quick` and the test files you touched. Run the full `bun run check` once at the end, starting with `set -o pipefail; `.
10. If a test fails and then passes, report it with its entry from `.check/failures.log`.
11. A copy of the project for an experiment includes `.gitignore`. Without it, Oxlint follows the link to `node_modules` and uses up the machine's memory.

## Before you report

12. Merge the integration branch into yours with `git merge -m "chore: merge <integration branch> into ticket <NN>" <integration branch>`. If that changed anything, run `bun run check` again. Leave the worktree clean.
13. In your ticket file, tick only the criteria you proved, set `Status: resolved`, and add `## Comments` with "For Tomas to review" (choices that fill gaps) and "For later tickets" (short).
14. Report in under 15 lines: branch, worktree path, last commit, check result with test counts, anything unproven, and conflicts with the ticket or spec.

## Fixing review findings

The orchestrator uses two agents, one after the other, because one agent with every finding runs out of context:

1. **Bugs:** wrong behaviour, security and races. Each fix starts with a test that fails.
2. **Cleanup:** wording, names, duplication and seed data. A fresh agent starts from the merged bug fixes.

Verify each finding in the code before changing anything. If one is wrong, leave the code and say why. Where a fix changes something a ticket's comments describe, update that comment.
