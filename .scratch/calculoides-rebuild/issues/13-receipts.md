# Receipts: keep or drop

Type: grilling
Label: wayfinder:grilling
Status: open
Blocked by: 02, 10

## Question

Do receipts stay in the rebuild, and if so, how do they work?

Tomas wants them only if a free tier works, and will drop them at the first sign that they complicate the rest of the build. A receipt is a photo or PDF attached to an expense; the app does not read the amount.

[Neon backups, Postgres driver and receipt storage](02-neon-driver-receipt-storage.md) found a free option that needs no new service: a table in the same database, with uploads up to 4.5 MB.

If they stay, decide the allowed file types and sizes, how many per expense, who can see them, and what happens to them on archive and delete. If they go, close this ticket and list receipts under "Out of scope" on the map.
