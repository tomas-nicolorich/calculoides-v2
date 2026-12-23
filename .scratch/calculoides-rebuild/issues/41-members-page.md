# Members page

Type: build
Status: ready-for-agent
Blocked by: 38

Build step 3. Details: [Invitation and members screens](14-invitation-members-screens.md) (prototype layout D), [Permissions as a whole](24-permissions.md).

## What to build

Members see who is in the Group. The Owner renames the Group and hands it to another Member.

## Acceptance criteria

- [ ] The list shows each current Member's avatar, name, email and an Owner badge, without join date or income.
- [ ] Members is in the sidebar, and in the More sheet on phones.
- [ ] Only the Owner sees Group settings, with the name and a Save button, and "Change Owner".
- [ ] A change of Owner takes effect at once, without the new Owner's approval. The old Owner becomes an ordinary Member, and the Group never has zero or two Owners.
- [ ] On phones, the Owner sees one section at a time through tabs, and other Members see only the list, without tabs.
- [ ] The permissions test exists. It calls the server as Owner, Member, Former Member and outsider, and covers the rows this ticket builds. Later tickets add theirs.
- [ ] If someone lost the Owner role while a dialog was open, the save is refused with the reason, and what they typed stays.
