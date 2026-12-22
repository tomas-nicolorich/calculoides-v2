# Invitation and members screens

Type: prototype
Label: wayfinder:prototype
Status: open
Blocked by: 07

## Question

How should inviting, pending invitations, the page behind an invitation link, ownership transfer, and renaming or deleting a Group look?

Keep the current design. The earlier screens are in the old repo's git history at `d435deb^`: `InviteMemberForm.tsx`, `InvitationList.tsx` and `AdminPanel.tsx`. Include where Members sits in the navigation.

Cover every case in [Invitation rules](07-invitation-rules.md): the Owner's list with resend, cancel and remove; the link page when logged out, logged in with another email, or no longer valid; the income step before joining; and where a User sees their unanswered Invitations inside the app.

Also cover leaving a Group, as settled in [What happens when a member leaves](06-member-leaves.md): the confirmation with the balance for each open Period, the choice of next Owner, and the last Member's offer to delete the Group.
