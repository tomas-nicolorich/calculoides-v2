# Leave, remove and rejoin

Type: build
Status: ready-for-agent
Blocked by: 43, 44

Build step 3. Details: [What happens when a member leaves](06-member-leaves.md), [Invitation and members screens](14-invitation-members-screens.md) point 7, [Data model](17-data-model.md) points 13 and 14.

## What to build

A Member leaves or is removed without losing the Group's history, and can come back later as the same Member. No screen creates records yet, so the tests add them directly.

## Acceptance criteria

- [ ] Leaving and removing ask for confirmation and show that Member's balance for each Open Period. A balance never blocks either.
- [ ] The person loses access at once, and their Group disappears from My Groups.
- [ ] They keep their full quotas in the month they leave and in earlier Open Periods. From the next month, the others' quotas change.
- [ ] Their records stay under their name, marked as a Former Member.
- [ ] Their customised Contributions are deleted, with a test.
- [ ] An Owner who leaves chooses the next one in the same dialog, with the Member of longest Tenure preselected. The handover and the departure succeed or fail together.
- [ ] The last Member can't leave. They get the delete dialog with a line explaining why.
- [ ] A Former Member who accepts a new Invitation continues their old Member record, enters an income again and restarts their Tenure. The months away stay without them.
- [ ] Leaving and rejoining in the same month doesn't change that month's quotas, unless the income differs.
- [ ] The permissions test covers leaving, removing and a Former Member's lack of access.
