# Profile and signing out

Type: build
Status: ready-for-agent
Blocked by: 38

Build step 3. Details: [Signup, confirmation and password reset](08-account-flows.md) points 7, 10, 11 and 13, [Mobile account menu](16-mobile-account-menu.md).

## What to build

A User changes their name, password and email from Profile, on desktop and phones, and signing out leaves nothing behind on the device.

## Acceptance criteria

- [ ] Changing the name shows everywhere the name appears.
- [ ] Changing the password needs the current one and at least 8 characters for the new one. It logs out every device except the one in use, and says "Password changed".
- [ ] Changing the email sends a link to the new address. The old email stays in use until the link is opened, and the old address gets a notice.
- [ ] Changing to an email that is taken shows the usual message, changes nothing and sends nothing.
- [ ] If the email can't be sent, the page says so and offers to try again.
- [ ] On phones, Profile is in the More sheet and shows the tabs Groups and More, with More highlighted, also when opened from inside a Group.
- [ ] Signing out clears all cached data.
- [ ] Browser journey 6 signs out and checks that no cached data remains.

## Comments

- From ticket 68, limiting the emails of this ticket (`countAttempt` in `src/server/attempts.ts`):
  - Changing the email sends two emails. Limit it per User, and also per new address, so that nobody can use it to flood a stranger's inbox. Count before looking up whether the address is taken, so both answer alike.
  - Give the new address a limit of its own, not `confirmationsToEmail`: `signUp` relies on an address without an account having had no confirmation email.
  - The current password on "change password" is a password check too, so wrong ones need a limit.
