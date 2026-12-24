// What browser tests of the Members page share.
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { Client } from 'pg';
import { heading, signUpAndConfirm } from './journey.ts';

export const noAccess = "This Group doesn't exist or you no longer have access";

export async function inDatabase<Result>(
  url: string,
  run: (client: Client) => Promise<Result>,
): Promise<Result> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

/**
 * Puts a User straight into the Group and its months, signing them up first if
 * needed. Journey 1 covers inviting someone and joining.
 */
export async function addMember(
  url: string,
  groupId: string,
  { name, email, incomeCents = 0 }: { name: string; email: string; incomeCents?: number },
): Promise<void> {
  await inDatabase(url, async (client) => {
    await client.query(
      'insert into users (id, name, email) values ($1, $2, $3) on conflict (email) do nothing',
      [randomUUID(), name, email],
    );
    const { rows } = await client.query<{ id: string }>(
      `insert into members (group_id, user_id) select $1, id from users where email = $2
       returning id`,
      [groupId, email],
    );
    await client.query(
      `insert into period_members (group_id, month, member_id, income_cents)
       select group_id, month, $2, $3 from periods where group_id = $1`,
      [groupId, rows[0]?.id, incomeCents],
    );
  });
}

/** Moves the Owner role behind the back of whatever is on screen. */
export async function makeOwner(url: string, groupId: string, email: string): Promise<void> {
  await inDatabase(url, async (client) => {
    await client.query('update members set is_owner = false where group_id = $1', [groupId]);
    await client.query(
      `update members set is_owner = true
       where group_id = $1 and user_id = (select id from users where email = $2)`,
      [groupId, email],
    );
  });
}

/** Creates a Group from My Groups. Returns its ID. */
export async function createGroup(page: Page, name: string): Promise<string> {
  await page.getByRole('button', { name: 'New Group' }).click();
  await page.getByLabel('Group Name').fill(name);
  await page.getByRole('button', { name: 'Create Group' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  const card = page
    .getByRole('main')
    .getByRole('link')
    .filter({ has: heading(page, name) });
  const address = await card.getAttribute('href');
  return address?.split('/').at(-1) ?? '';
}

export function row(page: Page, email: string): Locator {
  return page.getByRole('list', { name: 'Members' }).getByRole('listitem').filter({
    hasText: email,
  });
}

export function settings(page: Page): Locator {
  return page.getByRole('region', { name: 'Group settings' });
}

/** Signs up, creates a Group with Mel and Sam in it, and opens its Members page. */
export async function ownersPage(
  page: Page,
  app: { outbox: string; databaseUrl: string },
  tag: string,
) {
  const owner = `owner-${tag}@example.com`;
  const mel = `mel-${tag}@example.com`;
  const sam = `sam-${tag}@example.com`;
  await signUpAndConfirm(page, app.outbox, owner);
  const groupId = await createGroup(page, 'Flat');
  await addMember(app.databaseUrl, groupId, {
    name: 'Mel Member',
    email: mel,
    incomeCents: 100_000,
  });
  await addMember(app.databaseUrl, groupId, { name: 'Sam Saver', email: sam });
  await page.goto(`/members/${groupId}`);
  await expect(row(page, sam)).toBeVisible();
  return { groupId, owner, mel, sam };
}
