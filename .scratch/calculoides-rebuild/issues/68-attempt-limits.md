# Limit login, signup and email attempts

Type: build
Status: ready-for-agent
Blocked by: 31

Build step 1. Added on 2026-12-23 after the step 1 review. Tomas agreed that the first deploy waits for it. Details: [Signup, confirmation and password reset](08-account-flows.md), [Sign up, confirm and log in](31-signup-confirm-login.md).

## Why

Better Auth limits only requests to its own web addresses. Our screens call it through server functions, so nothing limits them. Once the app is public, anyone could guess passwords without limit, or send endless confirmation emails to an unconfirmed address. The emails would use up the Resend quota and hurt `calculoides.com`'s reputation as a sender.

## What to build

The server counts attempts in Postgres and refuses them above a limit. Vercel can run several copies of the app, so a count in memory isn't reliable.

These numbers are proposals. Tomas can change them in the step 1 review:

| What | Limit |
|---|---|
| Wrong passwords for one email from one network address | 10 in 15 minutes |
| Wrong passwords from one network address, all emails together | 50 in 15 minutes |
| Signups from one network address | 10 in an hour |
| Confirmation emails to one email, from anywhere | 5 in an hour |

No limit locks an email for everyone, because a stranger could then lock a User out.

## Acceptance criteria

- [ ] Each limit in the table works, also when attempts arrive at the same time. The numbers are together in one place.
- [ ] Above a limit, the screen says "Too many attempts. Try again in a few minutes." and keeps what was typed, except the password. Limits of an hour say "in an hour".
- [ ] A refused login doesn't check the password, and a refused signup doesn't hash one.
- [ ] The answer above a limit is the same whether or not the email has an account.
- [ ] A successful login isn't counted and clears the count for that email and network address.
- [ ] Signing up, logging in before confirming and pressing "Try again" a few times still works within the limits.
- [ ] The network address comes from a header that Vercel sets and a visitor can't fake. The ticket names the header and links the Vercel page that says so.
- [ ] The new table is in `assets/schema.sql` and in a migration. It holds no passwords, and old counts are deleted without a scheduled job.
- [ ] Tests set the time themselves and don't wait.
- [ ] Tickets 39, 40 and 42 each get a comment on how to limit the emails they send.
