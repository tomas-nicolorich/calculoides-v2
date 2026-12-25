# Answer an Invitation

Type: build
Status: resolved
Blocked by: 42

Build step 3. Details: [Invitation rules](07-invitation-rules.md) points 8 to 15, [Invitation and members screens](14-invitation-members-screens.md) points 9 to 11, [Income changes and open periods](20-income-changes-open-periods.md) point 2.

## What to build

An invited person opens the link or finds the Invitation on My Groups, enters their income and joins, or declines.

## Acceptance criteria

- [x] Logged out, the link page shows the Group, who sent the Invitation last and the invited email, with "Create account" and "Log in". Both fill in the email and return to the Invitation.
- [x] Signing up through the link confirms the email without another email. It also replaces an earlier unconfirmed signup, whose links stop working.
- [x] Logged in with another email, the page names both emails and offers to log out and continue. That account can't answer.
- [x] One card has the income, "Join" and "Decline". Joining needs an income, and 0 must be entered on purpose.
- [x] A new Member counts from the current month. Past Open Periods stay without them.
- [x] My Groups shows unanswered Invitations for the User's confirmed email at the top, with "Accept" and "Decline".
- [x] Opening a link never answers it. Declining an accepted Invitation is refused.
- [x] Expired, cancelled, replaced and answered links show one page that says to ask the Owner for a new one and doesn't name the Group. A Member who reopens the link they accepted goes to the Group.
- [x] Browser journey 1 now covers inviting someone and having them join.

## Comments

### For Tomas to review in 46 (2026-12-24)

**What a link reveals**

- Signing up through a link with the email of a confirmed account says "Check your email" and sends the "account exists" email, as any signup does. A new email goes straight in. So whoever holds the link learns whether that email has an account. Only the invited inbox gets the link, and whoever it is forwarded to.
- Whoever holds a forwarded link can create the account for the invited email, with a password of their choosing, while that email has no confirmed account. This follows from "opening the link proves access to that inbox". A password reset takes the account back.

**Choices that fill gaps**

- A Member who is logged out and reopens the link they accepted sees "This link no longer works". They go to the Group only when logged in.
- "Log in" and "Create account" open on the Invitation's own address, not on `/login` and `/signup`, so the email never goes into an address. The "account exists" email and the link that a login sends to an unconfirmed email lead to My Groups, where the Invitation waits.
- "Accept" on My Groups opens the card on a page of its own (`/join/<id>`), as layout D of the prototype does.
- "Decline" acts at once, without asking.
- The button says "Join Flat", as in the prototype.
- A resend stops the old link, but not the card on My Groups, which belongs to the same Invitation.
- Someone who is a Member already and has an Invitation of their own (possible after an email change) is sent to the Group by its link. Accepting keeps their income.
- Signing up through a link counts towards the 10 signups an hour of the network address.

Not tried on Vercel: signing up through a link logs in from the same request. Checked against the production build on this machine.

### For later tickets (2026-12-24)

**Former Members (45)**

- `joinAsMember` in `src/server/invitation-answers.ts` inserts the Member. A User has one Member row per Group, so for a Former Member the insert fails today. Continue the old record there: clear `left_at`, restart Tenure, and give them the income in the months from the current one. `recordsOf` in `test/answers.ts` counts their records.
- "Already a Member" means a current one everywhere else in that file, so a removed Member's old accepted link already shows the dead page.

**Answering**

- `openInvitationLink`, `openReceivedInvitation`, `receivedInvitations`, `acceptInvitation`, `declineInvitation` and `signUpByInvitation` are in `src/server/invitation-answers.ts`. An answer names the Invitation by the link's token or by its ID.
- Joining goes through `writeToPeriods`. It fills every month from the current one that isn't archived.
- `signUpWithProvenEmail` in `src/server/accounts.ts` confirms an email at once. Only pass it an email that was sent the link.

**Screens**

- `centsOf` in `src/money/money.ts` turns a typed amount into cents (47).
- `MyGroups` shows its `children` above the Groups; `routes/_app/groups.tsx` puts the Invitations there.
- `SignupEnd` in `screens/auth/auth-card.tsx` ends both signup forms.
- "Sign Out and continue" (`screens/invitations/other-email.tsx`) signs out with `useSignOut`, which tells the other tabs, and loads the page again.
- A screen outside `_app` that shows a User's data has to call `useLeaveAfterSignOut` itself, as the joining card does. The "another email" screen doesn't: its own log-out would send it to `/login`.

**Tests**

- `test/answers.ts` makes an invited User, and cancels, resends or expires their Invitation.
