# Savings Goals

Type: build
Status: ready-for-agent
Blocked by: 55

Build step 5. Details: [Savings under the period rule](21-savings-periods.md), [Permissions as a whole](24-permissions.md).

## What to build

Members set what they want to save and by which month, and see what each one should put in and whether they will make it.

## Acceptance criteria

- [ ] Any Member creates and edits a goal with a name, icon, target, Current Amount and target month. Only the Owner deletes one, after a confirmation. The permissions test covers this.
- [ ] The earliest target month is next month. A goal whose month has arrived can still have its other fields edited without changing the month.
- [ ] Each goal shows its progress, target month, Projected Date, and whether it is On Track, how many months late it is, or that it will never finish.
- [ ] Contributions follow Income Split and change when an income changes or someone leaves.
- [ ] A goal whose month has arrived stays open, shows as delayed and asks for the whole remainder.
- [ ] Months show correctly in any time zone.
- [ ] Savings is in the sidebar and the phone tabs, with Reload, Retry and an empty state that offers the first goal. A load error and the empty state never show together.
