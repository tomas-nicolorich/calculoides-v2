# Import script

Type: build
Status: ready-for-agent
Blocked by: 62

Build step 7. Details: [Migration, switch and rollback](18-migration-switch.md) points 1 to 7, [Importing Supabase passwords into Better Auth](03-password-import.md).

## What to build

One script moves people, passwords, Groups, categories and Savings Goals from a Supabase database into an empty new one. It is built and tested on made-up data with the old schema. It never reads the real database in this ticket.

## Acceptance criteria

- [ ] It copies, with their IDs, everything that the migration ticket lists. Each Group gets one Period, for the month of the import, and "Show who owes whom" is off everywhere.
- [ ] No Expense or Transfer moves.
- [ ] An imported User logs in with their old password, also one shorter than 8 characters, and the stored hash becomes scrypt. A wrong password is refused normally.
- [ ] It skips the Group that Tomas names as the Demo Group, Users who belong to no other Group, and logins without a User.
- [ ] A User without a name gets the part of their email before the @. An unconfirmed email stays unconfirmed.
- [ ] It lists each restricted category with its Members and a suggestion, and reads Tomas's answers from a file that Git ignores.
- [ ] It stops, writing nothing, if the new database isn't empty, a restricted category has no answer, two emails differ only in capitals, an amount breaks the limits, or an Owner isn't a Member. A test covers each case.
- [ ] Everything is written in one transaction, so a failure halfway leaves the database empty.
- [ ] It saves no copy of the data and prints no password hash.
