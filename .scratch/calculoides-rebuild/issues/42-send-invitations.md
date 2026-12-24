# Send and manage Invitations

Type: build
Status: resolved
Blocked by: 41

Build step 3. Details: [Invitation rules](07-invitation-rules.md) points 1 to 7, [Invitation and members screens](14-invitation-members-screens.md) point 4.

## What to build

The Owner invites someone by email and keeps track of every Invitation on the Members page. [Answer an Invitation](43-answer-invitation.md) builds the page behind the link.

## Acceptance criteria

- [x] The Owner enters an email, the person receives a link, and the list shows the Invitation. The app says "Invitation sent".
- [x] The list shows Invited, Not sent, Expired and Declined, with Resend and Cancel while unanswered, Resend and Remove once expired, and Remove once declined.
- [x] An Invitation expires 7 days after it was last sent. Resending sends a new link, restarts the 7 days and makes the old link useless. Cancelling makes the link useless at once.
- [x] Inviting an email with an unanswered Invitation offers to resend it. An expired one is resent, a declined one is replaced, and a Member's email gets a message and no email. Capital letters make no difference.
- [x] Two invites to the same email at the same time create one Invitation.
- [x] If the email fails, the Invitation stays, marked "Not sent", and the Owner can resend it.
- [x] The database stores only a hash of the link's token.
- [x] Other Members don't see Invitations, and the permissions test covers this. A new Owner can manage the ones already sent.

## Comments

- From ticket 68, limiting the emails of this ticket (`countAttempt` in `src/server/attempts.ts`):
  - Anyone can create a Group and invite any address, so limit both the User who sends and the address that receives, across all Groups. Sending and resending count alike, and failed sends stay counted.
  - Count before saving or changing the Invitation, so that a refusal leaves the list as it was. Tomas hasn't agreed any numbers.
  - The message is `tooMany` in `src/screens/auth/submission.ts`. Move it somewhere shared when this screen needs it.

### For Tomas to review in 46 (2026-12-24)

**Proposed limits**, not agreed yet (in `limits` in `src/server/attempts.ts`):

| What | Limit |
|---|---|
| Invitation emails sent by one User, across all Groups | 20 in an hour |
| Invitation emails to one address, from all Users and Groups | 5 in an hour |

- Because of the second limit, any User can use up an address's 5 and block other Groups from inviting it for an hour.
- The email goes from `calculoides.com` to any address, with the Group's name and the sender's name, which the sender chose. Only these limits hold back spam.

**Choices that follow the prototype or fill gaps**

- "Cancel" and "Remove" act at once, without asking first, as in the prototype. The spec says deletes ask for confirmation.
- A row says "Expires on 31 December", not the prototype's "Expires in 5 days".
- A declined row says "They declined the Invitation", without the date, because the database doesn't keep it.
- An Invitation says "Not sent" until its email has left, so it can show that for a moment on another screen.
- The form doesn't choose the new record's ID. If the answer to an invite is lost, trying again says the email "already has an unanswered Invitation" and offers to resend. The database keeps one per email either way.
- No real email has been sent. The new email was checked in the local folder only.

### For later tickets (2026-12-24)

**Answering (43)**

- The link is `<BETTER_AUTH_URL>/invitations/<token>`. Nothing answers that address yet, so it shows "not found".
- To find the Invitation, export `hashOf` from `src/server/invitation-emails.ts` and select the row whose `token_hash` is `hashOf(token)`.
- A link works if there is such a row, its `status` is `unanswered` and `expiresAt` is after `currentInstant()`. An `accepted` row leads its Member to the Group. Cancelled, replaced and resent links have no row. Don't reject by `email_failed`: the server can stop between sending and clearing it.
- `sent_by` is who sent it last. `email` is stored in lowercase.
- Accepting and declining set `status`, under the Group's row lock (see ticket 41's comment). No row to lock means the Group was deleted (ticket 44). Resending and removing already leave `accepted` rows alone.
- Tests: `test/invitations.ts` invites someone, reads the newest token and fakes an answer (`answered`). `invitationLinkSentTo` in `test/outbox.ts` reads the link, also in browser tests.
- `tooMany` is still in `src/screens/auth/submission.ts`, and this screen imports it from there. Moving it would have clashed with 39 and 40.

**Members page (45)**

- The sections and dialogs of the loaded page moved to `src/screens/members/members-sections.tsx`. `members-page.tsx` keeps loading and errors.

**Emails (39, 40)**

- Emails with one paragraph and one button use `ActionEmail` in `src/email/layout.tsx`. `confirm-email.tsx` now does too.
