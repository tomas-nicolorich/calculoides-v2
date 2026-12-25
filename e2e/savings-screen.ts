// What browser tests of the Savings screen share.
import { randomUUID } from 'node:crypto';
import type { Locator, Page } from '@playwright/test';
import { monthAfter } from '../src/calendar/months.ts';
import { currentMonth } from '../src/calendar/today.ts';
import { signUpAndConfirm } from './journey.ts';
import { addMember, createGroup, inDatabase } from './members-page.ts';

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

export const card = (page: Page, name = 'Sofa') => page.getByRole('article', { name });

export const contributions = (page: Page, name = 'Sofa') =>
  page.getByRole('region', { name: `Contributions to ${name}` }).getByRole('listitem');

export const adjust = (goal: Locator) => goal.getByRole('button', { name: 'Adjust' }).click();

export const warning = (goal: Locator) => goal.getByRole('button', { name: /^Over Balance/u });

export async function chooseMenu(page: Page, item: 'Edit' | 'Delete', name = 'Sofa') {
  await page.getByRole('button', { name: `Options for ${name}` }).click();
  await page.getByRole('menuitem', { name: item }).click();
}
