# Feature inventory

Type: research
Label: wayfinder:research
Status: resolved

## Question

What can a user do in the old app today, what could they do before the Next.js port that they can't do now, and which open audit items affect each area?

Read the current screens, the server code and the deleted `frontend/` screens in git history. List every feature by screen, and mark any that the brief's seven items and "keep everything usable today" would leave out. Check specifically whether the expense list inside a category (`CategoryExpenseList.tsx`) was lost. Note which of the 13 files in `openspec/specs/` no longer match the code.

## Answer

Full inventory by screen, with audit items and spec mismatches: `git show research/feature-inventory:docs/research/feature-inventory.md`. It comes from reading the code; nobody ran the app.

**Would be dropped** if the rebuild took only the brief's seven items plus today's features. [Lost features to bring back](19-lost-features.md) decides each one:

1. Choosing which Members a Budget Category applies to (the Member Subset).
2. The expense list inside a category.
3. Join date and income in the member list.
4. Remembering the last Group, and staying on the same section when switching Group.
5. Reload and Retry on Groups and the dashboard.
6. Error messages when saving or deleting a category, or creating a Transfer, fails.

**Corrections to the brief:**

- The redesign of 2026-05-28 removed the invitation, archive and ownership screens and the category expense list, before the Next.js port. The files exist at `d435deb^` and earlier.
- No screen offers undo after archiving. The 10 seconds is only a server rule.
- The glossary reserves some actions for the Owner, but the code lets any Member make Transfers for others and change others' Contributions.

**Faults in the deployed version.** GitHub's latest production deployment is `main` at `8d1cf05` (checked 2026-12-22). `develop` fixes both faults:

- Saving a Budget Category deletes its member links, which also deletes its Transfers.
- Transfers never change a Member's Remaining Balance on the dashboard or the savings ceiling. The category cards do count them ([Old feature specs](25-old-feature-specs.md) corrected this on 2026-12-23).

**Specs:** 5 match the code, 6 mostly match, and `app-navigation-shell` and `client-data-cache` don't.
