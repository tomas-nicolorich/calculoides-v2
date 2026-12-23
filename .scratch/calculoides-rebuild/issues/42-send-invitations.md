# Send and manage Invitations

Type: build
Status: ready-for-agent
Blocked by: 41

Build step 3. Details: [Invitation rules](07-invitation-rules.md) points 1 to 7, [Invitation and members screens](14-invitation-members-screens.md) point 4.

## What to build

The Owner invites someone by email and keeps track of every Invitation on the Members page. [Answer an Invitation](43-answer-invitation.md) builds the page behind the link.

## Acceptance criteria

- [ ] The Owner enters an email, the person receives a link, and the list shows the Invitation. The app says "Invitation sent".
- [ ] The list shows Invited, Not sent, Expired and Declined, with Resend and Cancel while unanswered, Resend and Remove once expired, and Remove once declined.
- [ ] An Invitation expires 7 days after it was last sent. Resending sends a new link, restarts the 7 days and makes the old link useless. Cancelling makes the link useless at once.
- [ ] Inviting an email with an unanswered Invitation offers to resend it. An expired one is resent, a declined one is replaced, and a Member's email gets a message and no email. Capital letters make no difference.
- [ ] Two invites to the same email at the same time create one Invitation.
- [ ] If the email fails, the Invitation stays, marked "Not sent", and the Owner can resend it.
- [ ] The database stores only a hash of the link's token.
- [ ] Other Members don't see Invitations, and the permissions test covers this. A new Owner can manage the ones already sent.

## Comments

- From ticket 68, limiting the emails of this ticket (`countAttempt` in `src/server/attempts.ts`):
  - Anyone can create a Group and invite any address, so limit both the User who sends and the address that receives, across all Groups. Sending and resending count alike, and failed sends stay counted.
  - Count before saving or changing the Invitation, so that a refusal leaves the list as it was. Tomas hasn't agreed any numbers.
  - The message is `tooMany` in `src/screens/auth/submission.ts`. Move it somewhere shared when this screen needs it.
