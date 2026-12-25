// Records and people that browser tests put straight into the current month, to
// have many of them or some that the User doing the test could not record.
import { today } from '../src/calendar/today.ts';
import { inDatabase } from './members-page.ts';

interface Where {
  url: string;
  groupId: string;
}

/** `count` Transfers in the category, from one Member to another, by their names. */
export async function transfersInDatabase(
  { url, groupId }: Where,
  { from, to, cents, count = 1 }: { from: string; to: string; cents: number; count?: number },
): Promise<void> {
  const member = `(select members.id from members join users on users.id = members.user_id
    where members.group_id = $1 and users.name =`;
  await inDatabase(url, (client) =>
    client.query(
      `insert into transfers
         (group_id, category_id, giver_id, receiver_id, amount_cents, date)
       select $1, (select category_id from period_categories where group_id = $1 limit 1),
         ${member} $2), ${member} $3), $4, $5
       from generate_series(1, $6)`,
      [groupId, from, to, cents, today(), count],
    ),
  );
}

/** `count` Expenses in the category, paid by the Member of that name, today or on `date`. */
export async function expensesInDatabase(
  { url, groupId }: Where,
  {
    paidBy,
    description,
    count = 1,
    date = today(),
  }: { paidBy: string; description: string; count?: number; date?: string },
): Promise<void> {
  await inDatabase(url, (client) =>
    client.query(
      `insert into expenses
         (group_id, category_id, payer_id, description, amount_cents, date)
       select $1, (select category_id from period_categories where group_id = $1 limit 1),
         (select members.id from members join users on users.id = members.user_id
          where members.group_id = $1 and users.name = $2),
         $3, 100, $4
       from generate_series(1, $5)`,
      [groupId, paidBy, description, date, count],
    ),
  );
}
