# Invitation rules

Type: grilling
Label: wayfinder:grilling
Status: resolved

## Question

How does an Invitation work from sending to joining?

Decide whether it expires, whether the Owner can cancel or resend it, what someone without an account sees when they open the link, what happens when they are logged in with a different email, and which states an Invitation can move between. The old app lets a decline overwrite an accepted Invitation and compares emails case-sensitively.

## Answer

The Owner invites one email address, the link works for 7 days, and only a User with that email can accept it. Decided with Tomas on 2026-12-22. The terms are in [the glossary](../../../GLOSSARY.md).

### Sending

1. **Who:** only the Owner sends, resends and cancels Invitations. They belong to the Group, so a new Owner can manage the ones already sent.
2. **Expiry:** an Invitation expires 7 days after it was last sent.
3. **Resending:** it keeps the same Invitation, sends a new link and restarts the 7 days. The old link stops working.
4. **Cancelling:** the link stops working immediately, and the app sends no email about it.
5. **Duplicates:** a Group has at most one unanswered Invitation per email. If the Owner invites that email again, the app offers to resend it. If the Invitation has expired, inviting again resends it. If the email belongs to a Member, the app says so and sends nothing.
6. **Failed email:** the app keeps the Invitation, tells the Owner that the email failed and offers to resend it.
7. **What the Owner sees:** unanswered, expired and declined Invitations. Accepted and cancelled ones disappear, and the Owner can remove expired and declined ones. Other Members don't see Invitations. The Owner gets no email when someone answers.

### Answering

8. **Matching the email:** the User's confirmed email must match the invited one, ignoring case. If a User changes their email, the new one decides which Invitations are theirs.
9. **Link opened while logged out:** the page shows the Group's name, who sent the Invitation last and the invited email, with "Create account" and "Log in". Both fill in the email and return to the Invitation. The page always shows both, so it never reveals whether that email has an account.
10. **Signing up through the link:** this confirms the invited email, because opening the link proves access to that inbox.
11. **Logged in with another email:** the page names both emails and offers to log out and continue. That account can't accept or decline.
12. **Inside the app:** a User with a confirmed email also sees their unanswered Invitations there and can answer them without the link.
13. **Accepting:** the User must enter their monthly income before they join. They can enter 0 on purpose. A Former Member continues their old Member record, as in [What happens when a member leaves](06-member-leaves.md).
14. **Declining:** the User must be logged in. Opening the link never answers the Invitation, so email scanners can't decline it.
15. **Links that no longer work:** expired, cancelled, replaced and answered links all show one page, which says to ask the Owner for a new Invitation and doesn't name the Group. A Member who reopens the link they accepted goes straight to the Group.

### States

| From | Can become |
|---|---|
| Unanswered | Accepted, declined, cancelled or expired |
| Expired | Unanswered again by resending, or removed |
| Declined | Removed; inviting that email again creates a new Invitation |
| Accepted, cancelled | Nothing |

**What the old code does:** any Member can invite, and Invitations never expire. `InvitationService.createInvitation` allows duplicates, and `sendInvitationEmail` only logs a failed email. `acceptInvitation` adds the Member with an income of 0, and `rejectInvitation` doesn't check the current state.
