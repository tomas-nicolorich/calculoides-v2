# Oxlint exception list

Type: grilling
Label: wayfinder:grilling
Status: resolved

## Question

Which Oxlint rules are on, and what is the written reason for each exception?

Start from the category table in the brief and the experiment in `/home/tomas/Work/tries/2026-12-22-oxlint-all-on`. Settle the exceptions in `suspicious` and `pedantic`, the selected rules from `restriction` and `style`, and the backend for type-aware rules (`oxlint-tsgolint` or `tsrs`).

## Answer

Settled with Tomas on 2026-12-22. The full config, with the reason beside each exception, is [`assets/oxlintrc.json`](../assets/oxlintrc.json). The new app starts from that file.

- **Categories:** `correctness`, `suspicious`, `pedantic` and `perf` are on. From `restriction` and `style`, only the 17 rules listed in the config are on; the rest add noise without catching bugs.
- **Severity:** every enabled rule is an error and fails CI. There are no warnings. A one-off exception in the code names its rule and gives a reason.
- **Off everywhere:** `react-in-jsx-scope`, `prefer-readonly-parameter-types`, `require-mock-type-parameters`, `no-inline-comments`, `no-autofocus`, and the `eslint` copy of `no-negated-condition` (the `unicorn` copy stays on).
- **Off in tests only:** `no-unsafe-type-assertion`, `strict-void-return`, `no-shadow` and both size limits.
- **Looser settings:** `eqeqeq` allows `!= null`. `strict-boolean-expressions` allows optional text and booleans in a condition, but not optional numbers, because €0 would count as missing.
- **Size limits:** 500 lines per file and 150 per function, without blanks and comments. Three files and three functions in the old app are over and must be split when they are ported: `ExpensesClient.tsx` (1,006 lines), `BudgetCategories.tsx` (828), `TransfersClient.tsx` (767), and the functions `ExpensesPageContent`, `getGroupSummary` and `SavingsGoalForm`.
- **Type-aware backend:** `oxlint-tsgolint`. `tsrs` had its first stable release on 2026-12-18 and was not tested. Oxlint uses `tsrs` automatically once it is installed, so switching later means swapping one package.

**Checked:** Oxlint 1.99.0 accepts the config and runs 403 rules. It reports 574 findings in the old app, against 15,817 with everything on; 225 of them are `curly`. The rules that are off and the overrides behave as described. The old `shared/tsconfig.json` uses a removed option (`moduleResolution=node10`), so type-aware counts for `shared/` may be low.

**For the build:**

- Ignore generated files such as `src/routeTree.gen.ts`.
- `process.env` is banned everywhere. Give the one settings file an override once its path exists.
- Import `@testing-library/jest-dom/vitest` once in a Vitest setup file. The old tests import it file by file, which causes 56 of the 57 `no-unassigned-import` findings.
