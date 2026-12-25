# Import script

Type: build
Status: resolved
Blocked by: 62

Build step 7. Details: [Migration, switch and rollback](18-migration-switch.md) points 1 to 7, [Importing Supabase passwords into Better Auth](03-password-import.md).

## What to build

One script moves people, passwords, Groups, categories and Savings Goals from a Supabase database into an empty new one. It is built and tested on made-up data with the old schema. It never reads the real database in this ticket.

## Acceptance criteria

- [x] It copies, with their IDs, everything that the migration ticket lists. Each Group gets one Period, for the month of the import, and "Show who owes whom" is off everywhere.
- [x] No Expense or Transfer moves.
- [x] An imported User logs in with their old password, also one shorter than 8 characters, and the stored hash becomes scrypt. A wrong password is refused normally.
- [x] It skips the Group that Tomas names as the Demo Group, Users who belong to no other Group, and logins without a User.
- [x] A User without a name gets the part of their email before the @. An unconfirmed email stays unconfirmed.
- [x] It lists each restricted category with its Members and a suggestion, and reads Tomas's answers from a file that Git ignores.
- [x] It stops, writing nothing, if the new database isn't empty, a restricted category has no answer, two emails differ only in capitals, an amount breaks the limits, or an Owner isn't a Member. A test covers each case.
- [x] Everything is written in one transaction, so a failure halfway leaves the database empty.
- [x] It saves no copy of the data and prints no password hash.

## Comments

All of this ran on made-up data on the local Postgres. Nothing has read Supabase or written to Neon.

### For Tomas to review (2026-12-25)

Choices made where the tickets and the spec say nothing or disagree. **Tomas agreed with all of them on 2026-12-26.** If an unconfirmed User has someone else's address, he decides what to do when the rehearsal finds one.

**Who moves**

- A User in **no Group** at all moves. Only those whose every Group is the Demo Group stay behind. The criterion's "Users who belong to no other Group" can be read either way.
- A **User without a login** moves without a password and unconfirmed. A password reset gives them one and confirms the email (tested).
- An **unconfirmed Member** stays unconfirmed, which replaces ticket 39's comment. Signing up with their email keeps their User, name and password, and emails a confirmation link; through an Invitation's link too, which then says "Check your email" instead of logging in. An email change to their address sends nothing.
- **A risk of that:** after such a signup, the old password works and the new one doesn't. Whoever chose the old password can log in once the email's owner opens the link. So if someone signed up in the old app with another person's email, they keep a way into that account. A password reset by the owner ends it. The import lists every unconfirmed User who moves, by name and email, under "Users whose email is not confirmed": check whether any of them is someone else's address.

**Answers**

- `import-answers.json` holds `demoGroup` and, by category ID, `everyone` or `only these` (the Members linked now). An ID that isn't a Group, or isn't a restricted category, stops the import, so a restriction that disappears between the rehearsal and the switch gets noticed.
- A link to another Group's Member is ignored and listed.

**Stops beyond the ticket's list**

- A deleted, banned, SSO or anonymous login of a User who would move. A ban that has ended counts too.
- A User whose email is missing or blank, on the login or, without one, on the User.
- A password hash that isn't a whole bcrypt hash: the version, a cost from 4 to 31, and 53 characters of bcrypt's alphabet.
- A blank Group, category or Savings Goal name, and a Contribution that crosses Groups.
- No Users, logins, Groups or Members read, or a table that row-level security would cut rows from.
- **"Not empty" means a row in any table of the app**, `attempts` included. Production holds made-up data until the switch, so it has to be emptied first, and one login try after that stops the import.

**Values and addresses**

- All names are saved without surrounding spaces. A blank User name becomes the part of the lowercase email before the @. A long one moves as it is.
- `bun run import` reads `OLD_DATABASE_URL` and `NEW_DATABASE_URL` from `.env.import`. An address may carry only `sslmode`, `sslrootcert`, `channel_binding` and `application_name`, and a remote one needs `sslmode=verify-full`. Neon's copyable address says `require`.

### For later tickets (2026-12-25)

- **Comparison (64):** share `readOldDatabase` (amounts as text in euros, times as UTC text), `readAnswers` and `answerProblems` from `scripts/import/`, and `readMoveAddresses` from settings. Don't use `who-moves.ts`, which says who moves, or `new-rows.ts`, which converts the values: the comparison has to catch a mistake in either. It trims names, lowercases the login's email and fills a blank User name. `test/import.ts` and `test/old-database.ts` build the two databases. The made-up data has no category where no responsible Member has an income.
- **Rehearsal (65):** migrate the new database first. Not tried: the real role reading `auth.users` with `row_security = off`, TLS to Supabase's pooler (expect to need `sslrootcert`), and the real hashes.
- **After the switch:** once no `accounts.password` starts with `$2`, `src/server/imported-passwords.ts` and `bcryptjs` can go.
