# Create a Group

Type: build
Status: ready-for-agent
Blocked by: 31

Build step 1. Details: [Data model](17-data-model.md), [Mobile account menu](16-mobile-account-menu.md), [Archive and history screens](15-archive-history-screens.md) for the phone tabs, [Error and loading behaviour](26-error-loading.md).

## What to build

A User creates a Group by name, sees it on My Groups and opens it, on desktop and on a phone.

## Acceptance criteria

- [ ] Creating a Group makes the User its Owner and first Member, with an income of 0, and creates its Period for the current month in Madrid. All of it succeeds or fails together.
- [ ] Only the tables this needs exist so far, and they match `assets/schema.sql`.
- [ ] My Groups shows each Group's name, the User's role, the number of current Members, the total income and avatars. A new Group appears at once with 1 Member.
- [ ] Without Groups, an empty state offers to create one.
- [ ] My Groups has a Reload button, and a Retry button when loading fails.
- [ ] A card opens the Group's page. Someone who isn't a Member sees "This Group doesn't exist or you no longer have access" and a button to Groups.
- [ ] Desktop has the sidebar, which can be collapsed and remembers it. The Group switcher lists the User's Groups and keeps the section.
- [ ] Outside a Group, phones show the tabs Groups and More. More opens a sheet with name, email, dark mode and Sign Out. Inside a Group, More also has Groups.
- [ ] Menu items appear only for screens that exist.
- [ ] Retrying a failed creation can't create the Group twice.
- [ ] Browser journey 1 covers signing up, confirming and creating a Group.
