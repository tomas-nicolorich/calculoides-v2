# Sign up, confirm and log in

Type: build
Status: ready-for-agent
Blocked by: 29

Build step 1. Spec: "Accounts" and "Environments and deploys" in [the spec](../spec.md). Details: [Signup, confirmation and password reset](08-account-flows.md), [Local, preview and production environments](22-environments.md).

## What to build

A visitor signs up, opens the confirmation link from the email, is logged in, and can sign out and log in again. It looks like the current app, in light and dark mode.

## Acceptance criteria

- [ ] Signup asks for name, email and password, and then shows "Check your email". New passwords need at least 8 characters.
- [ ] The confirmation link works on any device, lasts 24 hours and logs the User in.
- [ ] A login with an unconfirmed email is refused, says why and sends a new link.
- [ ] Logins last 30 days and renew with use. Protected screens lead to the login page when nobody is logged in, and `/` leads to Groups or the login page.
- [ ] Signing out ends the login on the server.
- [ ] Better Auth uses the plural table names from `assets/schema.sql`, UUIDs and transactions. Emails are stored in lowercase.
- [ ] If the confirmation email can't be sent, signup says so and offers to try again. The app logs the failure.
- [ ] Locally, each email link appears in the terminal, and the full email is saved as an HTML file in a folder that Git ignores. Production sends through Resend from `no-reply@calculoides.com`.
- [ ] Emails are React Email components that can be viewed in its local preview.
- [ ] The theme follows the device until the User chooses, is then remembered under the same key as today, and never flashes the wrong colours.
- [ ] The shared components these screens need are ported with their behaviour tests.
