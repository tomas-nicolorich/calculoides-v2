# Password reset and repeated signups

Type: build
Status: ready-for-agent
Blocked by: 38

Build step 3. Spec: "Accounts" in [the spec](../spec.md). Details: [Signup, confirmation and password reset](08-account-flows.md).

## What to build

A User who forgot their password gets back in from any device, and signing up twice never leaves an account with someone else's password.

## Acceptance criteria

- [ ] The reset link lasts 1 hour and works on a device that didn't request it.
- [ ] A reset logs out every device, confirms the email, and then asks the User to log in.
- [ ] The reset page always shows the same message, whether or not the account exists or the email could be sent. The app logs a failed email.
- [ ] Signing up again before confirming replaces the name and password, and earlier confirmation links stop working.
- [ ] Signing up with a confirmed account's email shows "Check your email". The email says the account exists and links to login and password reset.
- [ ] Expired links show a page that offers a new one.
- [ ] A User whose login expired returns to the same screen after logging in.
- [ ] Browser journey 2 covers resetting a password and logging in again.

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
