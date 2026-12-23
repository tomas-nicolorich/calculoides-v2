# Switch

Type: build
Status: ready-for-human
Blocked by: 65

Build step 7. Details: [Migration, switch and rollback](18-migration-switch.md), "Switch" and "Going back".

## What to build

`calculoides.com` serves the new app, and every Member finds their Groups, categories and Savings Goals in it.

An agent prepares the checklist and the messages. Tomas runs every step, in the first days of a month.

## Acceptance criteria

- [ ] Members were told beforehand when it happens, that they log in again with the same password, and that Expenses and Transfers don't move.
- [ ] The production database is emptied of made-up data, and the auth address is set to `https://calculoides.com`.
- [ ] The old app is paused before the import starts.
- [ ] The import runs with the answers from the rehearsal, and the comparison passes. If anything differs, the old app is resumed and the switch stops.
- [ ] The domain points to the new app.
- [ ] Tomas logs in, adds and deletes an Expense, and receives a password reset email.
- [ ] Members are told that it's ready.
- [ ] The steps for going back are written down and ready: pause the new app, move the domain, resume the old one, and list the records entered since.
