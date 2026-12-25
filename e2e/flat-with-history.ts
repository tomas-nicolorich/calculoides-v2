// A Group with past months, for the browser tests of History and of archiving.
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { signUpAndConfirm } from './journey.ts';
import { addMember, createGroup, inDatabase } from './members-page.ts';
import { categoryInDatabase, monthBefore } from './months.ts';
import { expensesInDatabase } from './records-in-database.ts';

/**
 * Ada's Group, where she and Mel earn €1,000 each and Rent is €600, with two past
 * months. In the last one, Ada paid €1 of Rent and Mel gave her €100 of quota.
 * The one before has no records.
 */
export async function flatWithHistory(page: Page, app: { outbox: string; databaseUrl: string }) {
  const tag = randomUUID().slice(0, 8);
  const mel = `mel-${tag}@example.com`;
  await signUpAndConfirm(page, app.outbox, `ada-${tag}@example.com`);
  const groupId = await createGroup(page, 'Flat');
  await inDatabase(app.databaseUrl, (client) =>
    client.query('update period_members set income_cents = 100000 where group_id = $1', [groupId]),
  );
  await addMember(app.databaseUrl, groupId, {
    name: 'Mel Member',
    email: mel,
    incomeCents: 100_000,
  });
  await categoryInDatabase(app.databaseUrl, groupId, { name: 'Rent', amountCents: 60_000 });
  const last = await monthBefore(app.databaseUrl, groupId);
  const first = await monthBefore(app.databaseUrl, groupId);
  const where = { url: app.databaseUrl, groupId };
  await expensesInDatabase(where, { paidBy: 'Ada', description: 'Deposit', date: `${last}-03` });
  await inDatabase(app.databaseUrl, async (client) => {
    await client.query(
      'update period_categories set shows_amounts_owed = true where group_id = $1',
      [groupId],
    );
    await client.query(
      `insert into transfers
         (group_id, category_id, giver_id, receiver_id, amount_cents, date)
       select $1, (select category_id from period_categories where group_id = $1 limit 1),
         (select members.id from members join users on users.id = members.user_id
          where members.group_id = $1 and users.name = 'Mel Member'),
         (select id from members where group_id = $1 and is_owner), 10000, $2`,
      [groupId, `${last}-04`],
    );
  });
  return { groupId, mel, last, first };
}
