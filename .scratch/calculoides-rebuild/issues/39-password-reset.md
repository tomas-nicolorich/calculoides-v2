# Password reset and repeated signups

Type: build
Status: resolved
Blocked by: 38

Build step 3. Spec: "Accounts" in [the spec](../spec.md). Details: [Signup, confirmation and password reset](08-account-flows.md).

## What to build

A User who forgot their password gets back in from any device, and signing up twice never leaves an account with someone else's password.

## Acceptance criteria

- [x] The reset link lasts 1 hour and works on a device that didn't request it.
- [x] A reset logs out every device, confirms the email, and then asks the User to log in.
- [x] The reset page always shows the same message, whether or not the account exists or the email could be sent. The app logs a failed email.
- [x] Signing up again before confirming replaces the name and password, and earlier confirmation links stop working.
- [x] Signing up with a confirmed account's email shows "Check your email". The email says the account exists and links to login and password reset.
- [x] Expired links show a page that offers a new one.
- [x] A User whose login expired returns to the same screen after logging in.
- [x] Browser journey 2 covers resetting a password and logging in again.

## Comments

- From step 1: Better Auth only logs a failed send, so ticket 31 sends the confirmation email from the server function and waits for the result. Send the "account exists" email the same way and show the same message when it fails. Otherwise, while email is down, only a new address gets an error, and that reveals which emails have accounts.
- From step 1: the page for links that don't work must also cover a reopened, already used link. Better Auth sends a confirmed User who reopens one on without `?error=`, so someone not logged in reaches `/login` with no explanation.
- From step 1: "Try again" (`requestConfirmation`) can reveal an unconfirmed account while email is down. Only such an account gets an email, so only it can get "couldn't send", and a slow send gives it away too.
- For Tomas to decide here: signing up with someone's email and then logging in with that password reveals whether the email has a confirmed account. A new one says "not confirmed", a taken one "Incorrect email or password". Two of the spec's rules clash: no page reveals an account, and an unconfirmed login says why it is refused.
- From ticket 68, limiting the emails of this ticket (`countAttempt` in `src/server/attempts.ts`):
  - **Reset emails** need their own limit per email address, counted for every request, with or without an account. 5 in an hour would match the confirmation emails. Tomas hasn't agreed a number.
  - **"Account exists" email:** `signUp` already counts one confirmation email for every signup. When that `countAttempt` returns a refusal and the email is taken, send nothing and still answer "check-email".
  - **Signing up again before confirming** needs a new link. When the count is full none can go out, so decide what happens to the earlier links then.
  - **Timing:** a signup for a new email takes about 610 ms, because Better Auth holds `sendVerificationEmail` for 500 ms, and a taken one about 125 ms. An email sent directly gets no such floor, so hold the "account exists" answer as long.

### Decided with Tomas (2026-12-24)

- **Close the leak** of the open point above: a login with an unconfirmed email is answered as a wrong password. [Ticket 08](08-account-flows.md) point 1 and the spec say so.

### For review 46 (2026-12-24)

Choices made while building. Each one needs Tomas's yes or no.

- **Reset emails (proposal):** 5 an hour per email address, counted for every request, with or without an account.
- **Signing up again with the confirmation count full:** the earlier signup is still replaced and its links stop working. No new link goes out, and the screen says "Check your email" as for any address. A login with the new password brings a link an hour later. Keeping the earlier signup would keep working links to an account that may have someone else's password.
- **Links sent by a login** have a count of their own, 5 an hour. A shared count would show in how many "Try again"s are left which emails are unconfirmed. So one address can get up to 10 confirmation emails in an hour.
- **A new address with the count full** (someone asked for 5 links before it existed) still gets its first link, but after the answer. A failed send is only logged.
- **"Try again" after signup** signs up once more, so that it can still say the email couldn't be sent. It counts towards the 10 signups an hour of the network address.
- **A new link** asked for on the dead-link page never says whether it was sent.

Limits, not fixed:

- **The latest signup wins, also when it isn't yours.** Someone who signs up with your email after you, before you confirm, leaves their link in your inbox. Opening it gives you an account with their password, until you reset it. The spec's replacement rule only protects the other order.
- **A click on an old link at the very moment of a new signup** could confirm the new one: Better Auth 1.7.31 marks the User confirmed by email, not by ID. Read from its source, not tested.
- **A reset doesn't clear the wrong-password count.** A User who tried 10 wrong passwords and then reset waits up to 15 minutes.
- **Not tried on Vercel:** reset links, new confirmation links and the login's link are sent after the answer, through `waitUntil`. Try a reset on the live app (ticket 46 already asks for one).

### For later tickets (2026-12-24)

- **Email change (40):** a taken address sends nothing, so while email is down only a free address could say "couldn't send". That would show which emails have accounts. Also hold the taken answer as long as a sent one (`heldAnswer` in `src/server/background.ts`).
- **Shared pieces:** emails use `ActionEmail` in `src/email/layout.tsx` (from ticket 42; its `note` may now hold a link). `useRepeatedPassword` in `screens/submission.ts` compares two new passwords. `inBackground` (`server/background.ts`) is for work an answer must not wait for.
- **Invitations (43):** reuse `removeUnconfirmedSignup` and `register` in `src/server/accounts.ts` (export them). `register` copes with two signups at once, which would otherwise fail only for an email without a confirmed account.
- **Links end with what they were for:** a reset, a password change and an email change end the earlier reset links and the waiting email-change links (`src/server/account-links.ts`). Asking for and using a reset link is in `src/server/password-reset.ts`.
- **Import (63):** an unconfirmed email stays unconfirmed. Corrected by ticket 63: `removeUnconfirmedSignup` now keeps a User with a Member row, whom a signup only sends a new confirmation link. No Invitations are imported.
- **Tests:** `test/background.ts` waits for work done after an answer, `test/links.ts` opens emailed links, and `test/sender.ts` breaks or slows the email sender. Any new protected screen returns after an expired login by itself.
