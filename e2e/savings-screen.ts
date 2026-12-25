// What browser tests of the Savings screen share.
import { randomUUID } from 'node:crypto';
import type { Locator, Page } from '@playwright/test';
import { monthAfter } from '../src/calendar/months.ts';
import { currentMonth } from '../src/calendar/today.ts';
import { signUpAndConfirm } from './journey.ts';
import { addMember, createGroup, inDatabase } from './members-page.ts';

/** Only the month's answer has it. */
export const inMonth = 'isSelf';

export const month = currentMonth();
/** Four months to save in, after this one and before the target month. */
export const inFive = monthAfter(month, 5);

/** Ada's Group, in which she earns €3,000 and Mel €1,000, on its Savings screen. */
export async function savings(page: Page, app: { outbox: string; databaseUrl: string }) {
  const tag = randomUUID().slice(0, 8);
  const ada = `ada-${tag}@example.com`;
  const mel = `mel-${tag}@example.com`;
  await signUpAndConfirm(page, app.outbox, ada);
  const groupId = await createGroup(page, 'Flat');
  await inDatabase(app.databaseUrl, (client) =>
    client.query('update period_members set income_cents = 300000 where group_id = $1', [groupId]),
  );
  await addMember(app.databaseUrl, groupId, {
    name: 'Mel Member',
    email: mel,
    incomeCents: 100_000,
  });
  await page.goto(`/savings/${groupId}`);
  return { groupId, ada, mel };
}

/** €1,000 left to save by the target month. */
export function goalInDatabase(
  url: string,
  groupId: string,
  targetMonth: string,
  name = 'Sofa',
): Promise<unknown> {
  return inDatabase(url, (client) =>
    client.query(
      `insert into savings_goals
         (group_id, name, icon, target_cents, current_cents, target_month)
       values ($1, $2, 'sofa', 125000, 25000, $3)`,
      [groupId, name, targetMonth],
    ),
  );
}

/** A Contribution that someone else customises, behind the back of the screen. */
export function customiseInDatabase(
  url: string,
  groupId: string,
  { email, cents, goal = 'Sofa' }: { email: string; cents: number; goal?: string },
): Promise<unknown> {
  return inDatabase(url, (client) =>
    client.query(
      `insert into custom_contributions (group_id, goal_id, member_id, amount_cents)
       select g.group_id, g.id, m.id, $3 from savings_goals g
       join members m on m.group_id = g.group_id join users u on u.id = m.user_id
       where g.group_id = $1 and g.name = $2 and u.email = $4
       on conflict (goal_id, member_id) do update set amount_cents = excluded.amount_cents`,
      [groupId, goal, cents, email],
    ),
  );
}

/** The customised Contributions that are saved, as `[Member's name, cents]`. */
export function savedContributions(url: string, groupId: string): Promise<[string, number][]> {
  return inDatabase(url, async (client) => {
    const { rows } = await client.query<{ name: string; cents: number }>(
      `select u.name, c.amount_cents::int as cents from custom_contributions c
       join members m on m.id = c.member_id join users u on u.id = m.user_id
       where c.group_id = $1 order by u.name`,
      [groupId],
    );
    return rows.map(({ name, cents }) => [name, cents]);
  });
}

export const card = (page: Page, name = 'Sofa') => page.getByRole('article', { name });

export const contributions = (page: Page, name = 'Sofa') =>
  page.getByRole('region', { name: `Contributions to ${name}` }).getByRole('listitem');

export const adjust = (goal: Locator) => goal.getByRole('button', { name: 'Adjust' }).click();

export const warning = (goal: Locator) => goal.getByRole('button', { name: /^Over Balance/u });

export const openMenu = (page: Page, name = 'Sofa') =>
  page.getByRole('button', { name: `Options for ${name}` }).click();

export async function chooseMenu(page: Page, item: 'Edit' | 'Delete', name = 'Sofa') {
  await openMenu(page, name);
  await page.getByRole('menuitem', { name: item }).click();
}
