# Mobile account menu

Type: prototype
Label: wayfinder:prototype
Status: resolved

## Question

Where do sign-out, profile and the theme toggle go on mobile?

Inside a Group this is settled: they are in the bottom sheet of the More tab, below Members and Groups. See [Archive and history screens](15-archive-history-screens.md), whose prototype shows the sheet at `/?variant=H`.

What is left is the phone screens outside a Group, such as My Groups and Profile. The tab bar drops Dashboard, Records, Savings and History there, so decide which tabs remain and how the User reaches the same three things. Keep the current design.

## Answer

Outside a Group, phones show two tabs: Groups and More. Decided with Tomas on 2026-12-23, from a clickable prototype with three layouts. The chosen one is layout A in `~/Work/tries/2026-12-22-calculoides-account-menu`: run `bunx next dev -p 3119` there and open `/?variant=A`.

1. **Groups** opens My Groups.
2. **More** opens the same bottom sheet as inside a Group, without Members and Groups. It shows the User's name and email, then Profile, dark mode and Sign Out.
3. **Profile** is a page outside a Group, so it shows these two tabs too, with More highlighted. This also applies when the User opens it from inside a Group.
4. **Entering a Group** brings back its five tabs: Dashboard, Records, Savings, History and More.
5. **Top bar:** the logo still leads to My Groups, and the group switcher says "Select a group".

**Rejected:** Groups and Profile tabs, with dark mode and Sign Out at the bottom of the Profile page, below the password form; and no tab bar, with an account button in the top bar, because the account menu would move when the User enters a Group.
