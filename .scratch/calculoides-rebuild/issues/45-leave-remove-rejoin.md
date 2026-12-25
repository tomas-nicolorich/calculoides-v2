# Leave, remove and rejoin

Type: build
Status: resolved
Blocked by: 43, 44

Build step 3. Details: [What happens when a member leaves](06-member-leaves.md), [Invitation and members screens](14-invitation-members-screens.md) point 7, [Data model](17-data-model.md) points 13 and 14.

## What to build

A Member leaves or is removed without losing the Group's history, and can come back later as the same Member. No screen creates records yet, so the tests add them directly.

## Acceptance criteria

- [x] Leaving and removing ask for confirmation and show that Member's balance for each Open Period. A balance never blocks either.
- [x] The person loses access at once, and their Group disappears from My Groups.
- [x] They keep their full quotas in the month they leave and in earlier Open Periods. From the next month, the others' quotas change.
- [x] Their records stay under their name, marked as a Former Member.
- [x] Their customised Contributions are deleted, with a test.
- [x] An Owner who leaves chooses the next one in the same dialog, with the Member of longest Tenure preselected. The handover and the departure succeed or fail together.
- [x] The last Member can't leave. They get the delete dialog with a line explaining why.
- [x] A Former Member who accepts a new Invitation continues their old Member record, enters an income again and restarts their Tenure. The months away stay without them.
- [x] Leaving and rejoining in the same month doesn't change that month's quotas, unless the income differs.
- [x] The permissions test covers leaving, removing and a Former Member's lack of access.

## Comments

### For Tomas to review in 46 (2026-12-24)

**Not visible yet:** records are "marked as a Former Member" in the database only (`members.left_at`). No screen lists records, so nothing shows the mark. 49, 50 and 59 have to show it.

**Choices that fill gaps**

- A balance is what the Member paid minus their quotas: "under quota", "over quota" or "even". Every Open Period that counts them is listed, oldest first, including months without records, which show the whole quota as under quota.
- "Leave Group" and "Remove" stay disabled until the balances have loaded.
- The card on My Groups counts only current Members, so its total income leaves out someone who left this month, although that month still counts them.
- A removed Member can still have an unanswered Invitation to their email, and could rejoin with it. This needs an email change after the Owner invited the new address. Removing doesn't cancel it.
- Invitations sent by an Owner who has left stay, and still name them.
- The last Member's delete dialog keeps the usual text, "for all Members".

To try it, run `bun run db:seed`, log in as Ada and open the Members page.

### For later tickets (2026-12-24)

**Former Members**

- `leaveGroup` and `removeMember` are in `src/server/members.ts`. Both end in `makeFormer`, so add there whatever else has to stop when someone departs.
- A departure waits for writes to months and makes them wait. A write that was waiting runs afterwards, so check inside `write` that the User is still a current Member (48 to 50).
- 56, 57: a departure deletes the Member's `custom_contributions`. Saving one has to hold the Group (`changeGroup`) and check there that the Member is current, or a row can be saved after they left. Income Split divides among current Members only.
- A Former Member who rejoins keeps their ID. Their `joined_at` is then the day they rejoined.

**Reading months (47 to 54, 59)**

- `openPeriods` in `src/periods/read.ts` gives each Open Period as the calculations take it. Use a "repeatable read" transaction, and call `createMissingPeriods` first. It skips archived months.
- `monthName` and `yearOf` in `src/calendar/months.ts` name a month on screen.

**Tests**

- `test/rent-flat.ts` makes a Group with incomes and Rent, and `test/rejoin.ts` invites a Former Member back.
- `inTurn` in `test/locks.ts` fixes which of two requests goes first.
- `e2e/members-page.ts` holds what browser tests of the Members page share. Its `addMember` also counts the Member in the Group's months.
