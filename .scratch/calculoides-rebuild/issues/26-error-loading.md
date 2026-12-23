# Error and loading behaviour

Type: grilling
Label: wayfinder:grilling
Status: open

## Question

What does the app show while data loads, when a load or save fails, when a list is empty, and when cached data is out of date?

Settle one shared rule for all screens in TanStack Start. Include whether a change shows before the server confirms it, how other screens refresh after a save, and what happens when a save is refused because someone else changed or archived the month. [Lost features to bring back](19-lost-features.md) already settles the Reload and Retry buttons, and the dialogs that stay open with an error.

[Old feature specs](25-old-feature-specs.md) left these to decide here:

- **Cached data:** the old app treats data as fresh for 30 seconds, then reloads it when a screen opens, the window regains focus or the connection returns. It never polls, and retries a failed load once.
- **After a save,** the Group's other screens refresh.
- **Two people editing an income:** the last save wins, nothing shows before the server confirms, and an error keeps the row open.
- **Saving several incomes** sends one request per Member, so some can fail while others succeed.
- **Loading:** a skeleton where the screen's shape is known, a spinner where it isn't, and never "Loading…" text. Decide whether switching Group shows it again, and whether each dashboard section loads on its own.
- **Dashboard cards** have no agreed error state.
