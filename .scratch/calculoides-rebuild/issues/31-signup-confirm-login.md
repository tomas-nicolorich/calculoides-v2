# Sign up, confirm and log in

Type: build
Status: resolved
Blocked by: 29

Build step 1. Spec: "Accounts" and "Environments and deploys" in [the spec](../spec.md). Details: [Signup, confirmation and password reset](08-account-flows.md), [Local, preview and production environments](22-environments.md).

## What to build

A visitor signs up, opens the confirmation link from the email, is logged in, and can sign out and log in again. It looks like the current app, in light and dark mode.

## Acceptance criteria

- [x] Signup asks for name, email, password and the password again, and then shows "Check your email". (Tomas added the second password on 2026-12-23.) New passwords need at least 8 characters.
- [x] The confirmation link works on any device, lasts 24 hours and logs the User in.
- [x] A login with an unconfirmed email is refused, says why and sends a new link.
- [x] Logins last 30 days and renew with use. Protected screens lead to the login page when nobody is logged in, and `/` leads to Groups or the login page.
- [x] Signing out ends the login on the server.
- [x] Better Auth uses the plural table names from `assets/schema.sql`, UUIDs and transactions. Emails are stored in lowercase.
- [x] If the confirmation email can't be sent, signup says so and offers to try again. The app logs the failure.
- [x] Locally, each email link appears in the terminal, and the full email is saved as an HTML file in a folder that Git ignores. Production sends through Resend from `no-reply@calculoides.com`.
- [x] Emails are React Email components that can be viewed in its local preview.
- [x] The theme follows the device until the User chooses, is then remembered under the same key as today, and never flashes the wrong colours.
- [x] The shared components these screens need are ported with their behaviour tests.

## Comments

### For later tickets (2026-12-23)

**Screens (32 onwards)**

- A protected screen goes under `src/routes/_app/`. `_app.tsx` redirects visitors to `/login` and puts `user` (`id`, `name`, `email`) in the route context.
- That redirect only guards screens. Each server function has to check the login itself, with `currentUser(getRequestHeaders())` from `src/server/accounts.ts`.
- `src/screens/groups-placeholder.tsx` holds the only Sign Out control. Replace it with My Groups, and keep a Sign Out button (the browser tests use it, and the `My Groups` heading).
- Shared components are in `src/screens/ui/`. `Button` is `type="button"` unless a form passes `type="submit"`, unlike the old one.
- `FormField` in `src/screens/auth/auth-card.tsx` is uncontrolled: the form reads it on submit. Auth submit buttons stay disabled until the page is interactive.
- Database tests call the functions behind the server functions. Browser tests take `app.outbox` and `app.databaseUrl` from `e2e/app.ts`.

**Accounts (39, 40)**

- Better Auth only logs the failures of emails it sends itself. Send each new email from a server function and wait for it, as `resendConfirmation` does.
- Only `/api/auth/verify-email` is open to the web. A reset link needs its own route next to it.
- An expired or used-up link lands on `/groups?error=…`, which redirects to `/login` and drops the error.
- A signup with a taken email sends nothing. So it answers faster than a new signup, and succeeds while email is down, which tells a stranger that the account exists. Sending the "account exists" email closes both.
- If the first email failed and the visitor signs up again instead of pressing "Try again", no email goes out. Logging in sends one.
- Better Auth's rate limit covers only its own web addresses, so signup, login and "Try again" have no limit.

**First deploy (33)**

- The app needs `DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` and exactly one of `RESEND_API_KEY` or `EMAIL_OUTBOX`. Production sets the key.
- No real email has been sent. The Resend sender is tested with a faked `fetch`.
