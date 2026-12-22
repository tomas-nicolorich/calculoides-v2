# Migration, switch and rollback

Type: grilling
Label: wayfinder:grilling
Status: open
Blocked by: 02, 03, 17

## Question

How do the data and users move, and how do we go back if something is wrong?

Starting point: freeze the old app, copy the data, compare each group's totals, open the new app. Downtime is fine. Decide how the old app is frozen, which totals must match given that the period rule may change them, how Tomas reviews the category restrictions, how the domain moves, how long the old app and its database stay available, and what happens to data entered in the new app if we roll back.

The deployed old app deletes a category's Transfers whenever someone saves that category, and never counts Transfers in balances (see the [Feature inventory](04-feature-inventory.md)). So Transfers may be missing, and the old totals may be wrong. Decide what the comparison uses as the correct figure. On 2026-12-22 Tomas chose to leave the deployed app as it is, so this can continue until the switch.

Also decide the backup routine. Neon Free restores only the last 6 hours, and [Neon backups, Postgres driver and receipt storage](02-neon-driver-receipt-storage.md) suggests a daily `pg_dump` from Tomas's machine. If receipts stay, their files can't be in the daily dump, because of Neon's 5 GB monthly download limit (see [Receipts: keep or drop](13-receipts.md)).
