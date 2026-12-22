# Receipts: keep or drop

Type: grilling
Label: wayfinder:grilling
Status: resolved
Blocked by: 02, 10

## Question

Do receipts stay in the rebuild, and if so, how do they work?

Tomas wants them only if a free tier works, and will drop them at the first sign that they complicate the rest of the build. A receipt is a photo or PDF attached to an expense; the app does not read the amount.

[Neon backups, Postgres driver and receipt storage](02-neon-driver-receipt-storage.md) found a free option that needs no new service: a table in the same database, with uploads up to 4.5 MB.

**Capacity** (estimates; measure real receipts before settling the caps):

- With a 500 MB cap out of Neon's 1 GB, about 1,650 receipts fit at 300 KB each, or about 140 unshrunk phone photos at 3.5 MB. At 30 receipts a month, 300 KB each lasts over 4 years.
- So the browser has to shrink photos before upload. PDFs need a size limit instead, because the browser can't easily shrink them.
- Neon also allows 5 GB of downloads a month and suspends the database past that. Only viewing receipts counts towards it, because there are no backup dumps (Tomas, 2026-12-22). If dumps are added later, a full one every day would reach the limit at about 165 MB, or roughly 400 to 500 receipts.

If they stay, decide the allowed file types and sizes, how many per expense, who can see them, and what happens to them on archive and delete. If they go, close this ticket and list receipts under "Out of scope" on the map.

## Answer

Receipts are out of this rebuild. Decided with Tomas on 2026-12-22.

Storage would be free, but receipts still complicate the build, which was the condition for dropping them:

- They need photo shrinking in the browser, PDF size limits, an upload and viewing screen, a private download route, and their own archive and delete rules.
- They would share the app's database. Filling its 1 GB, or passing Neon's 5 GB of downloads a month, would affect the whole app.

**If they come back:** start from the capacity figures above and the storage options in [Neon backups, Postgres driver and receipt storage](02-neon-driver-receipt-storage.md). They can be added later as a new table linked to Expenses, so the data model doesn't need to prepare for them.
