# Lost features to bring back

Type: grilling
Label: wayfinder:grilling
Status: resolved

## Question

Which of the six features that the [Feature inventory](04-feature-inventory.md) found missing come back in the rebuild?

1. Choosing which Members a Budget Category applies to (the Member Subset). Without it, nobody can create or edit a restriction.
2. The expense list inside a category.
3. Join date and income in the member list.
4. Remembering the last Group, and staying on the same section when switching Group.
5. Reload and Retry on Groups and the dashboard.
6. Error messages when saving or deleting a category, or creating a Transfer, fails.

This ticket decides only whether each one returns. [Category restrictions and transfers](11-category-restrictions-transfers.md) decides how the Member Subset works.

## Answer

Five of the six come back, two of them in a smaller form (2 and 4). Join date and income in the member list stay out. Decided with Tomas on 2026-12-23.

1. **Member Subset:** comes back. A Member can choose which Members a Budget Category applies to when creating or editing it. [Category restrictions and transfers](11-category-restrictions-transfers.md) decides the rules.
2. **Expenses inside a category:** a "See expenses" link replaces the old list. It sits in the expanded category on the dashboard and opens Expenses filtered by that category and month.
3. **Join date and income in the member list:** both stay out. The dashboard already shows income, and join date shows nowhere, as today.
4. **Switching Group:** keeps the User in the same section, so Expenses stays Expenses. From a single month's page, it opens the other Group's History list. The app doesn't remember the last Group, because [Mobile account menu](16-mobile-account-menu.md) shows only Groups and More outside a Group.
5. **Reload and Retry:** Groups gets a Reload button, like the dashboard, Expenses, Transfers and Savings. Groups and the dashboard get a Retry button when loading fails.
6. **Error messages:** when saving or deleting a category, or creating a Transfer, fails, the dialog shows an error and stays open with what the User typed.
