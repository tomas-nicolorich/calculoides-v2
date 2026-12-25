# Step 3 review: accounts and Groups

Type: review
Status: resolved
Blocked by: 39, 40, 45

## What to build

Tomas deploys and tries everything about Users, Members and Invitations on the live app, on a computer and a phone.

## Acceptance criteria

- [x] Browser journeys 1, 2 and 6 pass in full.
- [x] Tests prove the three rules Better Auth doesn't cover: a second signup before confirming (`signup-again.db.test.ts`), a reset that confirms the email (`password-reset.db.test.ts`), and the notice about an email change (`email-change.db.test.ts`).
- [x] Tomas has run `bun run deploy` and tried a reset, an email change and an Invitation with real emails.
- [x] Tomas approves step 3.

## Try on the live app

Merge the pull request first: `bun run deploy` needs `main`. There is no new migration. Use two email addresses you can read, on a computer and a phone.

1. **Reset:** ask for a password reset on the computer and open the link on the phone. The email now leaves after the page has answered, which has never run on Vercel, so check that it arrives.
2. **Signup again:** sign up twice with a new email before confirming. The first link must fail and the second must log you in with the second name.
3. **Email change:** change your email in Profile and open the link. The old address must get a notice.
4. **Invitation:** invite the second address and join from its link, logged out. Signing up there must log you straight in.
5. **Members:** rename the Group, change the Owner, leave, invite the same person again and delete the Group.
6. **Sign out** on both devices, then press Back. No figures may show.

## Decide

Each ticket lists its smaller choices for review. These matter most:

**Limits**, proposed by the agents. **Decided 2026-12-25: accepted.** Wrong passwords typed for an email change count as wrong current passwords:

| What | Limit |
|---|---|
| Reset emails to one address | 5 in an hour |
| Confirmation links sent by a login, to one address | 5 in an hour, on top of the 5 from signing up |
| Email changes by one User | 5 in an hour |
| Email changes to one new address | 5 in an hour |
| Wrong current passwords by one User | 10 in 15 minutes |
| Invitation emails sent by one User | 20 in an hour |
| Invitation emails to one address | 5 in an hour |

**Security**

- **Someone else signs up with your email after you, before you confirm.** Their link lands in your inbox, and opening it gives you an account with their password until you reset it ([39](39-password-reset.md)). **Decided 2026-12-25: leave as is.**
- **Changing the email asks for no password**, so someone at your open laptop can move the account to their address ([40](40-profile-signout.md)). **Decided 2026-12-25: ask for the current password.** Built (`email-change.db.test.ts`).
- **A forwarded Invitation link** lets whoever holds it create the invited email's account while that email has no confirmed one, and shows whether it has one ([43](43-answer-invitation.md)). **Decided 2026-12-25: leave as is.**
- **An unconfirmed signup holds its email:** a stranger who signed up with your new address stops you changing to it ([40](40-profile-signout.md)). **Decided 2026-12-25: opening the change link replaces the unconfirmed signup.** Built (`email-change.db.test.ts`).

**Behaviour**

- "Cancel" and "Remove" on an Invitation, and "Decline", act without asking, although the spec says deletes ask for confirmation ([42](42-send-invitations.md), [43](43-answer-invitation.md)). **Decided 2026-12-25: leave as is.** The spec names the exception.
- A removed Member can rejoin with an Invitation they hadn't answered. It takes an email change after the Owner invited the new address ([45](45-leave-remove-rejoin.md)). **Decided 2026-12-25: leave as is.**

## Code review (2026-12-24)

Two reviewers checked the whole step, one against the repo's standards and one against the spec. Fixed, with tests that failed before:

- **Account takeover:** a waiting email-change link still worked after a password reset, so an attacker could take the account back. A reset, a password change and an email change now end all earlier reset and email-change links.
- **Midnight:** a Member who left as a month began could still count in the new month.

Not fixed or not checked:

- In the milliseconds between saving a reset password and confirming the email, a new signup could still replace an unconfirmed User.
- Nobody has tested whether a login with the old password, sent at the same moment as a reset, keeps its session.

## Open: a test that fails now and then (2026-12-25)

A unit or database test stopped the first deploy of `ddd43f9`, at 02:24. Its name wasn't kept. The same commit passed on GitHub, in later full runs, on fewer processor cores, and in the second deploy. Postgres logged the same errors as in a passing run, and the tests ran at normal speed, so a race in one test is the likely cause. The next time a check fails, keep the output from `FAIL` on before running it again.
