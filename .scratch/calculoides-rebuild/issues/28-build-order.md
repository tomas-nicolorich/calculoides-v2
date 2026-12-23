# Order of the build

Type: grilling
Label: wayfinder:grilling
Status: open
Blocked by: 25, 26, 27

## Question

Do the brief's six build steps still fit now that the rules are settled?

Decide the order, what each step delivers that can be checked on its own, and where the rehearsal and the switch from [Migration, switch and rollback](18-migration-switch.md) fall. [Data model](17-data-model.md) lists what is still untested, so decide which step proves each item.

[Old feature specs](25-old-feature-specs.md) left these to decide here:

- **First Period:** creating a Group must also create its first Period, because every record needs one.
- **Shared parts:** every screen uses the shared components, the theme and the app's navigation, so they come early.
- **History links:** the month selector and the archive notices link to History, but the brief builds the money screens in step 4 and History in step 5.

[Tests and CI](27-tests-ci.md) puts publishing the repo in the first step, after a scan of its history. Decide when the commit hook, the GitHub workflow and each browser journey start, because each journey needs its screens.
