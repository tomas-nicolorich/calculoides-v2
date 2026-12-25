# Profile and signing out

Type: build
Status: resolved
Blocked by: 38

Build step 3. Details: [Signup, confirmation and password reset](08-account-flows.md) points 7, 10, 11 and 13, [Mobile account menu](16-mobile-account-menu.md).

## What to build

A User changes their name, password and email from Profile, on desktop and phones, and signing out leaves nothing behind on the device.

## Acceptance criteria

- [x] Changing the name shows everywhere the name appears.
- [x] Changing the password needs the current one and at least 8 characters for the new one. It logs out every device except the one in use, and says "Password changed".
- [x] Changing the email sends a link to the new address. The old email stays in use until the link is opened, and the old address gets a notice.
- [x] Changing to an email that is taken shows the usual message, changes nothing and sends nothing.
- [x] If the email can't be sent, the page says so and offers to try again.
- [x] On phones, Profile is in the More sheet and shows the tabs Groups and More, with More highlighted, also when opened from inside a Group.
- [x] Signing out clears all cached data.
- [x] Browser journey 6 signs out and checks that no cached data remains.

## Comments

- From ticket 68, limiting the emails of this ticket (`countAttempt` in `src/server/attempts.ts`):
  - Changing the email sends two emails. Limit it per User, and also per new address, so that nobody can use it to flood a stranger's inbox. Count before looking up whether the address is taken, so both answer alike.
  - Give the new address a limit of its own, not `confirmationsToEmail`: `signUp` relies on an address without an account having had no confirmation email.
  - The current password on "change password" is a password check too, so wrong ones need a limit.

### For later tickets (2026-12-24)

- **Names** show on My Groups, the Members page and in the menus. A new screen with names reads `users.name` and puts its query under `['groups', groupId]`, so that changing the name reloads it.
- **Signing out** drops the query cache, tells other tabs and sends `Clear-Site-Data: "cache"`. `useLeaveAfterSignOut` (`src/screens/shell/signed-out.ts`) covers every screen under `_app`. A screen that keeps anything in browser storage has to remove it at sign-out.
- **Journey 6** (`e2e/profile.spec.ts`) runs full Chromium with the back/forward cache on. Use `history.back()` from the page there: `page.goBack` waits for a load that a kept page never makes.
- **Email links:** `handleAuthRequest` now catches what Better Auth throws and logs it without values. Before, the handler printed database errors with their values.
- **Emails** share `src/email/layout.tsx`: `ActionEmail` for one with a button, `EmailLayout` for a notice without one.
- **Not run:** no real email has been sent, and `Clear-Site-Data` has only run on a local address.

### For review 46

Limits, accepted by Tomas on 2026-12-25 (`limits` in `src/server/attempts.ts`):

| What | Limit |
|---|---|
| Email changes by one User | 5 in an hour |
| Email changes to one new address, from anyone | 5 in an hour |
| Wrong current passwords by one User | 10 in 15 minutes; a right one clears them |

Choices to check:

- **The notice goes to the old address when the change takes effect**, not when it is asked for. A taken address gets no link and so no notice. A notice sent at the request would tell the User, who reads the old inbox, whether the new address has an account. The cost: the old address can't react before the change.
- **Changing the email asks for the current password**, decided by Tomas on 2026-12-25 in [ticket 46](46-review-step-3.md). Before, someone at an open laptop could move the account to their own address. Changing or resetting the password ends a link that is waiting.
- **A taken address can still be told apart** by a logged-in User, which breaks the spec's "No page reveals whether an email has an account" ([ticket 39](39-password-reset.md) warned of the first way). While email is down, a taken address answers "Check the new inbox" and a free one says the email couldn't be sent. Every answer is held for 500 ms, so a send that takes longer than that shows in the timing. Closing it means dropping the "couldn't be sent" message, or emailing someone for a taken address too, and both change a spec rule. **Tomas accepted this on 2026-12-24**, and the spec names the exception.
- **An address held by an unconfirmed signup counts as free**, decided by Tomas on 2026-12-25. Opening the change link replaces that signup.
- **A link opened while logged out** changes the email and lands on login without a word.
- **Profile** has the email field in "Personal Information", as the account menu prototype drew it, but with its own button.
