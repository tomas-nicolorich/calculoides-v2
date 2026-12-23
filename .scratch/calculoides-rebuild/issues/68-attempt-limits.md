# Limit login, signup and email attempts

Type: build
Status: resolved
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

- [x] Each limit in the table works, also when attempts arrive at the same time. The numbers are together in one place.
- [x] Above a limit, the screen says "Too many attempts. Try again in a few minutes." and keeps what was typed, except the password. Limits of an hour say "in an hour".
- [x] A refused login doesn't check the password, and a refused signup doesn't hash one.
- [x] The answer above a limit is the same whether or not the email has an account.
- [x] A successful login isn't counted and clears the count for that email and network address.
- [x] Signing up, logging in before confirming and pressing "Try again" a few times still works within the limits.
- [x] The network address comes from a header that Vercel sets and a visitor can't fake. The ticket names the header and links the Vercel page that says so.
- [x] The new table is in `assets/schema.sql` and in a migration. It holds no passwords, and old counts are deleted without a scheduled job.
- [x] Tests set the time themselves and don't wait.
- [x] Tickets 39, 40 and 42 each get a comment on how to limit the emails they send.

## The network address

The server reads `x-vercel-forwarded-for` and no other header. Vercel's [request headers page](https://vercel.com/docs/headers/request-headers#x-vercel-forwarded-for) says it is identical to `x-forwarded-for`, which Vercel overwrites so that a visitor can't spoof it, and that a proxy in front of Vercel can change `x-forwarded-for` but not this one. Vercel [doesn't serve IPv6](https://vercel.com/docs/domains/working-with-dns), so a visitor can't move through a range of IPv6 addresses.

Where the header is missing (a developer's machine, tests, or a host that isn't Vercel), all visitors count as one address. The limits are therefore never off, and no setting turns them off. A production without the header would refuse Users far too early, which they would notice, instead of letting a guesser run free.

## Comments

### For later tickets (2026-12-23)

- **First deploy (33):** this has not run on Vercel. On the live app, try 11 wrong passwords for one email while sending a different made-up `x-vercel-forwarded-for` each time. The eleventh must be refused.
- **A new limit** goes in `limits` in `src/server/attempts.ts`, and its server function calls `countAttempt` before doing the work. The screens' messages are `tooMany` in `src/screens/auth/submission.ts`.
- **Tests:** `signUp` and `logIn` take the request's headers. Database tests pass `visitor()` from `test/visitor.ts`, and each browser test already sends an address of its own (`e2e/app.ts`).
- **Confirmation emails:** every signup counts one, for a new or a taken email, but no signup is refused by that count. This relies on an address without an account having had no confirmation email.
