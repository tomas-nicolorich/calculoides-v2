# Remove the old app

Type: build
Status: ready-for-human
Blocked by: 66

Build step 7. Can't start until 30 days after the switch. Details: [Migration, switch and rollback](18-migration-switch.md) points 11 to 13.

## What to build

The old app and its data are gone, and the new app no longer carries code that only the move needed.

## Acceptance criteria

- [ ] 30 days have passed since the switch, and Tomas confirms that there is no need to go back.
- [ ] Tomas deletes the old Vercel and Supabase projects. This loses the old Expenses and Transfers for good.
- [ ] Tomas deletes the file with the answers about restricted categories.
- [ ] The import and comparison scripts are removed from the repo.
- [ ] Support for old password hashes is removed once no User has one. If some Users haven't logged in yet, it stays, and a comment on this ticket says so.
