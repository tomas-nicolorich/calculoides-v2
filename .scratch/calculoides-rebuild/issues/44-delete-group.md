# Delete a Group

Type: build
Status: resolved
Blocked by: 41

Build step 3. Details: [Deleting groups, categories and "Delete all"](12-deleting.md) point 6, [Data model](17-data-model.md) point 7.

## What to build

The Owner deletes a Group and everything in it after typing its name.

## Acceptance criteria

- [x] "Delete" is in Group settings, and only the Owner sees it. The permissions test covers it.
- [x] The dialog asks for the Group's name and stays disabled until it matches. It says that the delete is permanent.
- [x] The delete works while other Members remain, and with archived months, records, Invitations and Savings Goals in the Group. A database test shows that nothing of the Group is left.
- [x] User accounts stay, and other Groups don't change.
- [x] Afterwards the Owner lands on My Groups. Other Members who open the Group see that it doesn't exist or they no longer have access.

[Print the Monthly Plan and Report](61-print-documents.md) adds the suggestion to print reports first.

## Comments

### For Tomas to review (2026-12-24)

- The button says "Deleting…" while it works, where the spec's rule for saves says "Saving…".
- The typed name has to match exactly, capitals included. Spaces at either end are ignored. Only the screen asks for the name; the server checks who is asking.
- If the answer to a delete is lost, trying again shows "This Group doesn't exist or you no longer have access", although the first try worked.
- My Groups shows no "Flat was deleted" message, which the prototype had. The app has no such messages yet.

### For later tickets (2026-12-24)

- `deleteGroup` is in `src/server/groups.ts`. `changeGroup` now takes `lock: 'update'`, which also stops rows that point at the Group from being added while it runs.
- 42: whatever answers an Invitation and locks the Group's row has to treat "no row" as a Group that is gone, because a delete can finish while it waits.
- 45: the last Member gets `DeleteGroupDialog` (`src/screens/members/delete-group-dialog.tsx`) with `explanation` saying why. Nothing passes `explanation` yet, so 45 has to test it. Mount the dialog outside Group settings, with a new `key` for each opening, as `members-page.tsx` does.
- 48 to 50: `writeToPeriods` answers `missing` for a deleted Group, without running `write`, so no permission check happens there. Word `missing` so that it fits.
- 61: the print suggestion goes into the dialog's text.
- A new table with a `group_id` makes `src/server/delete-group.db.test.ts` fail until `test/full-group.ts` puts a row in it.
