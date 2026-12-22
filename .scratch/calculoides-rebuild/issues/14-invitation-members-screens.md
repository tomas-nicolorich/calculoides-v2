# Invitation and members screens

Type: prototype
Label: wayfinder:prototype
Status: resolved
Blocked by: 07

## Question

How should inviting, pending invitations, the page behind an invitation link, ownership transfer, and renaming or deleting a Group look?

Keep the current design. The earlier screens are in the old repo's git history at `d435deb^`: `InviteMemberForm.tsx`, `InvitationList.tsx` and `AdminPanel.tsx`. Include where Members sits in the navigation.

Cover every case in [Invitation rules](07-invitation-rules.md): the Owner's list with resend, cancel and remove; the link page when logged out, logged in with another email, or no longer valid; the income step before joining; and where a User sees their unanswered Invitations inside the app.

Also cover leaving a Group, as settled in [What happens when a member leaves](06-member-leaves.md): the confirmation with the balance for each open Period, the choice of next Owner, and the last Member's offer to delete the Group.

## Answer

One Members page holds everything about managing a Group. Desktop shows it as a single page; phones split it into tabs. Decided with Tomas on 2026-12-22, from a clickable prototype with three layouts. The chosen one is layout D in `~/Work/tries/2026-12-22-calculoides-members-screens`: run `bunx next dev -p 3117` there and open `/?variant=D`.

### Navigation

1. **Sidebar:** "Members" comes after Savings, and "Groups" stays below it.
2. **Phones:** Members is in the More tab's sheet, together with Groups. The logo and the group switcher still lead to the other Groups. [Archive and history screens](15-archive-history-screens.md) settled this later on 2026-12-22; Members first had its own tab.

### Members page

3. **Members:** a list with each Member's avatar, name, email and an "Owner" badge. A User's own row has "Leave". The Owner sees "Remove" on the others, and its confirmation shows that Member's balance for each Open Period.
4. **Invitations, Owner only:** the email field sits above the list. Each row has a badge (Invited, Not sent, Expired or Declined), a line of detail and visible buttons: Resend and Cancel while unanswered, Resend and Remove once expired, Remove once declined.
5. **Group settings, Owner only:** the name with a Save button, "Change Owner", and "Delete", which asks for the Group's name.
6. **Phones:** the Owner gets the tabs Members, Invitations and Settings, and sees one section at a time. Other Members have only the list, so they get no tabs.
7. **Leaving:** one dialog shows the balance for each Open Period and, for the Owner, the choice of next Owner. The last Member gets the delete dialog instead, with a line explaining why.
8. Dialogs open as bottom sheets on phones, as they do today.

### Invited person

9. **Link pages** use the same centred card as the login page. There is one each for logged out, logged in with another email, and no longer valid.
10. **Joining:** one card has the income field, "Join" and "Decline". There is no separate income step.
11. **Inside the app:** an unanswered Invitation is a card at the top of My Groups with "Accept" and "Decline". "Accept" opens the joining card.

**Rejected:** a Group page with tabs on desktop too, with a banner for received Invitations; and one list mixing Members and invited people, with actions hidden in menus and a red dot on the group switcher.

The prototype doesn't cover the signup and login forms behind the link, or a Former Member rejoining.
