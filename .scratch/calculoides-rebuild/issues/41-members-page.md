# Members page

Type: build
Status: resolved
Blocked by: 38

Build step 3. Details: [Invitation and members screens](14-invitation-members-screens.md) (prototype layout D), [Permissions as a whole](24-permissions.md).

## What to build

Members see who is in the Group. The Owner renames the Group and hands it to another Member.

## Acceptance criteria

- [x] The list shows each current Member's avatar, name, email and an Owner badge, without join date or income.
- [x] Members is in the sidebar, and in the More sheet on phones.
- [x] Only the Owner sees Group settings, with the name and a Save button, and "Change Owner".
- [x] A change of Owner takes effect at once, without the new Owner's approval. The old Owner becomes an ordinary Member, and the Group never has zero or two Owners.
- [x] On phones, the Owner sees one section at a time through tabs, and other Members see only the list, without tabs.
- [x] The permissions test exists. It calls the server as Owner, Member, Former Member and outsider, and covers the rows this ticket builds. Later tickets add theirs.
- [x] If someone lost the Owner role while a dialog was open, the save is refused with the reason, and what they typed stays.

## Comments

### For Tomas to review (2026-12-24)

These follow the prototype or fill gaps in the ticket:

- "Change Owner" is hidden while the Owner is the only Member, because there is nobody to hand the Group to.
- The dialog preselects the other Member who joined first, and lists people as "Name (email)" instead of the prototype's "Member since".
- Your own row says "(you)".
- "Members" sits between Dashboard and Groups in the sidebar (Savings doesn't exist yet), highlighted blue like Dashboard.
- If the answer to a change of Owner is lost, trying again says "You are no longer the Owner", although the first try worked. The list then shows the new Owner.

To see the page with several Members, run `bun run db:seed` and log in as Ada.

### For later tickets (2026-12-24)

**Permissions**

- `src/permissions/permissions.ts` has one line per action in `rules`. A rule sees only the actor; 48 to 50 have to pass it the record too ("only ones they paid").
- `changeGroup` (`src/permissions/change-group.ts`) locks the Group's row, checks the action and runs the change. It returns `refused` with what the User still is. Use it for anything about a Group or who is in it; months still go through `writeToPeriods`.
- The permissions table takes one row per action, in a `test/*-rows.ts` file that a `src/server/permissions-*.db.test.ts` tries (`test/permissions.ts`). `test/flat.ts` gives each case a Group with an Owner, a Member and a Former Member, plus an outsider, with their Member IDs.
- 42: accepting or declining an Invitation is done by someone who isn't a Member yet, so `changeGroup` doesn't fit. Lock the Group's row the same way, with `holdGroup` from the same file.
- 44: `changeGroup` locks `for no key update`, and ticket 34 asks a delete to lock `for update` before anything else. Give `changeGroup` that choice.
- 45: leave and remove have to go through `changeGroup`, or a change of Owner can collide with them.

**Screens** (`src/screens/members/`)

- 42: add "Invitations" to `sections` in `members-page.tsx`, between Members and Settings. The phone tabs follow. `ui/badge.tsx` has the tones for its badges.
- 44: "Delete" goes into `group-settings.tsx`.
- 45: "Leave" and "Remove" go into the rows of `member-list.tsx`, and `ui/select.tsx` chooses the next Owner.
- `useGroupSave` reloads after a save and words the refusals. Its wording assumes a save only the Owner is offered, so Leave needs its own.
- A Member who is removed while a dialog is open keeps the dialog and the message, because the save doesn't reload then. A background reload still replaces the page with "no access".
