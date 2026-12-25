// Past months and ready categories for browser tests, which no screen can make.
import { randomUUID } from 'node:crypto';
import { inDatabase } from './members-page.ts';

/** A category for everyone, in every month the Group has. */
export async function categoryInDatabase(
  url: string,
  groupId: string,
  { name, amountCents }: { name: string; amountCents: number },
): Promise<void> {
  await inDatabase(url, async (client) => {
    const id = randomUUID();
    await client.query('insert into categories (id, group_id) values ($1, $2)', [id, groupId]);
    await client.query(
      `insert into period_categories
         (group_id, month, category_id, name, amount_cents, applies_to_everyone)
       select group_id, month, $2, $3, $4, true from periods where group_id = $1`,
      [groupId, id, name, amountCents],
    );
  });
}

/**
 * A copy of the Group's oldest month, one month earlier, with its incomes and
 * categories. Returns it as an address writes it, like `2026-03`.
 */
export function monthBefore(url: string, groupId: string): Promise<string> {
  return inDatabase(url, async (client) => {
    const { rows } = await client.query<{ month: string }>(
      `insert into periods (group_id, month)
       select group_id, (min(month) - interval '1 month')::date from periods
       where group_id = $1 group by group_id returning to_char(month, 'YYYY-MM') as month`,
      [groupId],
    );
    await client.query(
      `insert into period_members (group_id, month, member_id, income_cents)
       select group_id, (month - interval '1 month')::date, member_id, income_cents
       from period_members where group_id = $1
       and month = (select min(month) from period_members where group_id = $1)`,
      [groupId],
    );
    await client.query(
      `insert into period_categories
         (group_id, month, category_id, name, icon, amount_cents, applies_to_everyone)
       select group_id, (month - interval '1 month')::date, category_id, name, icon,
         amount_cents, true
       from period_categories where group_id = $1
       and month = (select min(month) from period_categories where group_id = $1)`,
      [groupId],
    );
    return rows[0]?.month ?? '';
  });
}
