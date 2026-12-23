# Create a Group

Type: build
Status: resolved
Blocked by: 31

Build step 1. Details: [Data model](17-data-model.md), [Mobile account menu](16-mobile-account-menu.md), [Archive and history screens](15-archive-history-screens.md) for the phone tabs, [Error and loading behaviour](26-error-loading.md).

## What to build

A User creates a Group by name, sees it on My Groups and opens it, on desktop and on a phone.

## Acceptance criteria

- [x] Creating a Group makes the User its Owner and first Member, with an income of 0, and creates its Period for the current month in Madrid. All of it succeeds or fails together.
- [x] Only the tables this needs exist so far, and they match `assets/schema.sql`.
- [x] My Groups shows each Group's name, the User's role, the number of current Members, the total income and avatars. A new Group appears at once with 1 Member.
- [x] Without Groups, an empty state offers to create one.
- [x] My Groups has a Reload button, and a Retry button when loading fails.
- [x] A card opens the Group's page. Someone who isn't a Member sees "This Group doesn't exist or you no longer have access" and a button to Groups.
- [x] Desktop has the sidebar, which can be collapsed and remembers it. The Group switcher lists the User's Groups and keeps the section.
- [x] Outside a Group, phones show the tabs Groups and More. More opens a sheet with name, email, dark mode and Sign Out. Inside a Group, More also has Groups.
- [x] Menu items appear only for screens that exist.
- [x] Retrying a failed creation can't create the Group twice.
- [x] Browser journey 1 covers signing up, confirming and creating a Group.

## Comments

### For later tickets (2026-12-23)

**Screens**

- A Group's page is `/dashboard/$groupId` (`src/screens/groups/group-page.tsx`, a placeholder until ticket 47).
- The switcher keeps the section of any address with `$groupId`. A new screen adds its menu item to `shell/sidebar.tsx` and `shell/phone-tab-bar.tsx`.
- Put a Group's queries under `['groups', groupId]`, so that one reload after a save covers them. `screens/query-client.ts` holds the freshness and retry rules.
- TanStack splits a route file into several, so module state in a route file is copied, not shared.
- Tailwind drops a theme colour whose full `var(--color-…)` name isn't written out in the source.

**Server (34 onwards)**

- `myGroups` reads incomes from the Period of the current month only. Ticket 34 must create that Period before this read, or a new month shows €0.00.
- `createGroup` writes the first Period itself.
- `bun run db:seed` (`scripts/seed-data.ts`) makes a User who can log in, with Groups that have an Owner, Members and a current Period. It adds Members itself until invitations exist (42, 43).

**Accounts (39, 40)**

- An expired login leads to `/login` from `screens/query-client.ts` and `routes/_app.tsx`. Returning to the same screen (39) needs both to pass the address on.
- Sign Out is `shell/use-sign-out.tsx`. Profile (40) goes into the sidebar and the More sheet.
