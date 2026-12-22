# Receipts: keep or drop

Type: grilling
Label: wayfinder:grilling
Status: open
Blocked by: 02, 10

## Question

Do receipts stay in the rebuild, and if so, how do they work?

Tomas wants them only if a free tier works, and will drop them at the first sign that they complicate the rest of the build. A receipt is a photo or PDF attached to an expense; the app does not read the amount.

[Neon backups, Postgres driver and receipt storage](02-neon-driver-receipt-storage.md) found a free option that needs no new service: a table in the same database, with uploads up to 4.5 MB.

**Capacity** (estimates; measure real receipts before settling the caps):

- With a 500 MB cap out of Neon's 1 GB, about 1,650 receipts fit at 300 KB each, or about 140 unshrunk phone photos at 3.5 MB. At 30 receipts a month, 300 KB each lasts over 4 years.
- So the browser has to shrink photos before upload. PDFs need a size limit instead, because the browser can't easily shrink them.
- Neon also allows 5 GB of downloads a month and suspends the database past that. A full `pg_dump` every day would reach it once the database is about 165 MB, or roughly 400 to 500 receipts. Leave receipt files out of the daily dump and include them weekly: at 500 MB that uses about 2.2 GB a month.

If they stay, decide the allowed file types and sizes, how many per expense, who can see them, and what happens to them on archive and delete. If they go, close this ticket and list receipts under "Out of scope" on the map.
