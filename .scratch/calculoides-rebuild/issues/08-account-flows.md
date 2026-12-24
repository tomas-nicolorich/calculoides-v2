# Signup, confirmation and password reset

Type: grilling
Label: wayfinder:grilling
Status: resolved

## Question

How do signup, email confirmation, password reset and changing an email or password work with Better Auth?

Decide whether an email must be confirmed before use, the password rules, how long links and sessions last, whether a reset logs out other devices, and what signup says for an email that already has an account. Reset links must work on any device. Also decide whether the app keeps its current domain and the Resend sender `invites@calculoides.com`.

[Invitation rules](07-invitation-rules.md) settled two things: signing up through an Invitation link confirms the invited email, and only a User whose confirmed email matches can answer an Invitation.

From [Importing Supabase passwords into Better Auth](03-password-import.md):

- Better Auth lets unconfirmed emails log in unless `requireEmailVerification` is on. Supabase refuses them.
- Better Auth's minimum password length is 8, and the old app allows 6. Existing short passwords still work, but new and reset ones need 8 unless we lower the minimum.

## Answer

A User must confirm their email before using the app, every link works on any device, and no page reveals whether an email has an account. Decided with Tomas on 2026-12-22.

### Signup and confirmation

1. **Confirming:** the app refuses a login until the email is confirmed. The confirmation link lasts 24 hours and also logs the User in. An unconfirmed User who tries to log in is told so and gets a new link.
   - **Changed with Tomas on 2026-12-24** ([ticket 39](39-password-reset.md)): the login no longer says the email is unconfirmed. It answers as for a wrong password, "Incorrect email or password, or the email isn't confirmed yet. Check your inbox.", and still sends the new link when the password is right. Telling them would show whether an email has a confirmed account: sign up with it, then log in.
2. **Invitations:** signing up through an Invitation link confirms the invited email, so that User gets no confirmation email.
3. **Email that already has a confirmed account:** signup shows the usual "Check your email" page. The email says the account exists and links to login and password reset.
4. **Signing up again before confirming:** the latest name and password replace the earlier ones, and earlier confirmation links stop working. This also applies when the second signup comes through an Invitation. Otherwise, someone could sign up first with another person's email, and that person would later confirm an account with the wrong password.

### Passwords and logins

5. **Rules:** new and changed passwords need at least 8 characters, with no rules about symbols or numbers. Existing shorter passwords keep working.
6. **Reset:** the link lasts 1 hour. A reset logs out every device, and the User then logs in with the new password. It also confirms the email, because opening the link proves access to that inbox.
7. **Change from the profile:** the User enters their current password, as today. The change logs out every device except the one in use.
8. **Logins:** they last 30 days and renew with use.
9. **Expired links:** the page offers to send a new one.

### Changing an email

10. **New feature:** the old profile page can only change the name and password. The app sends a link to the new address, and the old email stays in use until the User opens it. The old address gets a notice but doesn't have to approve, because that would block anyone who lost that inbox.
11. **Email already taken:** the User sees the usual "Check the new inbox" message, nothing changes, and the owner of that address gets no email.

### Sending

12. **Domain and sender:** the app stays on `calculoides.com`. Resend sends every email, Invitations included, from `Calculoides <no-reply@calculoides.com>`.
13. **Failed email:** signup and email changes say the email couldn't be sent and offer to try again. The reset page always shows its usual message, because an error would reveal that the account exists. The app logs every failure.

### What Better Auth 1.7.31 does by itself

Read from its source, not tested:

- With `requireEmailVerification` on, signup already answers the same way for an existing email. `onExistingUserSignUp` is the hook for the email in point 3.
- The defaults to change are 1 hour for confirmation links and 7 days for logins. `revokeSessionsOnPasswordReset` and `revokeOtherSessions` are off unless set.
- `password.ts` never sets `emailVerified`, so point 6 needs our own code, for example in `onPasswordReset`.
- Points 4 and 10 (the notice) need our own code or a check during the build.
