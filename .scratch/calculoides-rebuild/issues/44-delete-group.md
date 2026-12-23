# Delete a Group

Type: build
Status: ready-for-agent
Blocked by: 41

Build step 3. Details: [Deleting groups, categories and "Delete all"](12-deleting.md) point 6, [Data model](17-data-model.md) point 7.

## What to build

The Owner deletes a Group and everything in it after typing its name.

## Acceptance criteria

- [ ] "Delete" is in Group settings, and only the Owner sees it. The permissions test covers it.
- [ ] The dialog asks for the Group's name and stays disabled until it matches. It says that the delete is permanent.
- [ ] The delete works while other Members remain, and with archived months, records, Invitations and Savings Goals in the Group. A database test shows that nothing of the Group is left.
- [ ] User accounts stay, and other Groups don't change.
- [ ] Afterwards the Owner lands on My Groups. Other Members who open the Group see that it doesn't exist or they no longer have access.

[Print the Monthly Plan and Report](61-print-documents.md) adds the suggestion to print reports first.
