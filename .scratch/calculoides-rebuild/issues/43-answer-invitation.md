# Answer an Invitation

Type: build
Status: ready-for-agent
Blocked by: 42

Build step 3. Details: [Invitation rules](07-invitation-rules.md) points 8 to 15, [Invitation and members screens](14-invitation-members-screens.md) points 9 to 11, [Income changes and open periods](20-income-changes-open-periods.md) point 2.

## What to build

An invited person opens the link or finds the Invitation on My Groups, enters their income and joins, or declines.

## Acceptance criteria

- [ ] Logged out, the link page shows the Group, who sent the Invitation last and the invited email, with "Create account" and "Log in". Both fill in the email and return to the Invitation.
- [ ] Signing up through the link confirms the email without another email. It also replaces an earlier unconfirmed signup, whose links stop working.
- [ ] Logged in with another email, the page names both emails and offers to log out and continue. That account can't answer.
- [ ] One card has the income, "Join" and "Decline". Joining needs an income, and 0 must be entered on purpose.
- [ ] A new Member counts from the current month. Past Open Periods stay without them.
- [ ] My Groups shows unanswered Invitations for the User's confirmed email at the top, with "Accept" and "Decline".
- [ ] Opening a link never answers it. Declining an accepted Invitation is refused.
- [ ] Expired, cancelled, replaced and answered links show one page that says to ask the Owner for a new one and doesn't name the Group. A Member who reopens the link they accepted goes to the Group.
- [ ] Browser journey 1 now covers inviting someone and having them join.
