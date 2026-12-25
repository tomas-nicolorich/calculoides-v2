// Savings Goals on the Savings screen. What the server takes and refuses is
// tested on the server, and what a card works out in screens/savings.
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { monthAfter, monthAndYear, yearOf } from '../src/calendar/months.ts';
import { currentMonth } from '../src/calendar/today.ts';
import { failAnswersWith } from './answers.ts';
import { test } from './app.ts';
import { heading, signUpAndConfirm } from './journey.ts';
import { addMember, createGroup, inDatabase, makeOwner } from './members-page.ts';
import { categoryInDatabase, monthBefore } from './months.ts';

const month = currentMonth();
/** Four months to save in, after this one and before the target month. */
const inFive = monthAfter(month, 5);

/** Only the goals' answer has it, once there is one. */
const inGoals = 'targetCents';
/** Only the month's answer has it. */
const inMonth = 'isSelf';

/** Ada's Group, in which she earns €3,000 and Mel €1,000, on its Savings screen. */
async function savings(page: Page, app: { outbox: string; databaseUrl: string }) {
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

function goalInDatabase(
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

const card = (page: Page, name = 'Sofa') => page.getByRole('article', { name });

const contributions = (page: Page) =>
  page.getByRole('region', { name: 'Contributions to Sofa' }).getByRole('listitem');

/** What the card shows under a label. */
const under = (goal: Locator, label: string) =>
  goal.locator('div', { has: goal.page().getByRole('term').filter({ hasText: label }) }).last();

async function pickMonth(dialog: Locator, wanted: string): Promise<void> {
  const page = dialog.page();
  await dialog.getByRole('button', { name: /^Target Date/u }).click();
  const picker = page.getByRole('dialog', { name: 'Target Date' });
  // It opens in next month's year, and `wanted` is in that one or the one after.
  if (yearOf(wanted) !== yearOf(monthAfter(month, 1))) {
    await picker.getByRole('button', { name: 'Next year' }).click();
  }
  await picker.getByRole('button', { name: monthAndYear(wanted) }).click();
  await expect(picker).toBeHidden();
}

const adjust = (goal: Locator) => goal.getByRole('button', { name: 'Adjust' }).click();

const warning = (goal: Locator) => goal.getByRole('button', { name: /^Over Balance/u });

async function chooseMenu(page: Page, item: 'Edit' | 'Delete'): Promise<void> {
  await page.getByRole('button', { name: 'Options for Sofa' }).click();
  await page.getByRole('menuitem', { name: item }).click();
}

test('the first Savings Goal is added, changed and deleted', async ({ page, app }) => {
  await savings(page, app);
  await page.getByRole('button', { name: 'Add your first Savings Goal' }).click();
  const dialog = page.getByRole('dialog', { name: 'New Savings Goal' });
  const save = dialog.getByRole('button', { name: 'Save Savings Goal' });
  await expect(save).toBeDisabled();
  await dialog.getByLabel('Name').fill('Sofa');
  await dialog.getByLabel('Target (€)').fill('1250');
  await dialog.getByLabel('Current Amount (€)').fill('250');
  await expect(dialog).toContainText('Required to save this Savings Goal');
  await dialog.getByRole('button', { name: /^Target Date/u }).click();
  // Next month is the earliest: this month and the years before can't be picked.
  const picker = page.getByRole('dialog', { name: 'Target Date' });
  await expect(
    picker.getByRole('button', { name: monthAndYear(month), disabled: false }),
  ).toHaveCount(0);
  await expect(picker.getByRole('button', { name: 'Previous year' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await pickMonth(dialog, inFive);

  await save.click();

  await expect(page.getByRole('dialog')).toBeHidden();
  const goal = card(page);
  await expect(goal).toContainText('Target €1,250.00');
  await expect(goal).toContainText('€250.00 / €1,250.00');
  await expect(goal).toContainText('On Track');
  await expect(under(goal, 'Target Date')).toContainText(monthAndYear(inFive));
  await expect(under(goal, 'Projected Date')).toContainText(monthAndYear(monthAfter(month, 4)));
  await expect(goal).toContainText('€250.00/mo');
  await expect(contributions(page)).toHaveText([
    /Ada75\.0%€187\.50$/u,
    /Mel Member25\.0%€62\.50$/u,
  ]);

  await chooseMenu(page, 'Edit');
  const editing = page.getByRole('dialog', { name: 'Edit Savings Goal' });
  await expect(editing.getByLabel('Target (€)')).toHaveValue('1250.00');
  await editing.getByLabel('Current Amount (€)').fill('1250');
  await editing.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(goal).toContainText('Reached');
  await expect(under(goal, 'Projected Date')).toContainText('—');
  await expect(goal).toContainText('€0.00/mo');

  await chooseMenu(page, 'Delete');
  const confirmation = page.getByRole('dialog', { name: 'Delete Savings Goal' });
  await expect(confirmation).toContainText(
    'This permanently deletes "Sofa" and its Contributions.',
  );
  await confirmation.getByRole('button', { name: 'Cancel' }).click();
  await expect(goal).toBeVisible();
  await chooseMenu(page, 'Delete');
  await confirmation.getByRole('button', { name: 'Delete Savings Goal' }).click();

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText('No Savings Goals found.')).toBeVisible();
});

test('a Savings Goal is created, and a Contribution customised', async ({ page, app }) => {
  await savings(page, app);
  await page.getByRole('button', { name: 'Add your first Savings Goal' }).click();
  const dialog = page.getByRole('dialog', { name: 'New Savings Goal' });
  await dialog.getByLabel('Name').fill('Sofa');
  await dialog.getByLabel('Target (€)').fill('1250');
  await dialog.getByLabel('Current Amount (€)').fill('250');
  await pickMonth(dialog, inFive);
  await dialog.getByRole('button', { name: 'Save Savings Goal' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  const goal = card(page);
  const adas = goal.getByLabel('Contribution for Ada');
  const onIncomeSplit = [/Ada75\.0%€187\.50$/u, /Mel Member25\.0%€62\.50$/u];
  await expect(contributions(page)).toHaveText(onIncomeSplit);

  await adjust(goal);
  await expect(adas).toHaveValue('187.50');
  await adas.fill('100');

  // €162.50 a month takes seven months for the €1,000 still to save.
  await expect(goal).toContainText('€162.50/mo');
  await expect(goal).toContainText(`Projected Date: ${monthAndYear(monthAfter(month, 7))}`);
  await expect(under(goal, 'Projected Date')).toContainText(monthAndYear(monthAfter(month, 4)));
  await goal.getByRole('button', { name: 'Cancel' }).click();
  await expect(contributions(page)).toHaveText(onIncomeSplit);

  await adjust(goal);
  await expect(adas).toHaveValue('187.50');
  await adas.fill('-5');
  await expect(goal.getByRole('alert')).toContainText('Enter a valid non-negative amount for Ada.');
  await expect(goal.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
  await adas.fill('100');
  await goal.getByRole('button', { name: 'Save Changes' }).click();

  await expect(adas).toHaveCount(0);
  await expect(goal).toContainText('Delayed 2mo');
  await expect(under(goal, 'Projected Date')).toContainText(monthAndYear(monthAfter(month, 7)));
  const custom = [/Ada75\.0%Customised Contribution€100\.00$/u, /€62\.50$/u];
  await expect(contributions(page)).toHaveText(custom);
  await page.reload();
  await expect(contributions(page)).toHaveText(custom);

  await adjust(goal);
  await goal.getByRole('button', { name: 'Reset to Income Split' }).click();
  await expect(adas).toHaveValue('187.50');
  await goal.getByRole('button', { name: 'Undo Reset' }).click();
  await expect(adas).toHaveValue('100.00');
  await goal.getByRole('button', { name: 'Reset to Income Split' }).click();
  await goal.getByRole('button', { name: 'Save Changes' }).click();

  await expect(adas).toHaveCount(0);
  await expect(contributions(page)).toHaveText(onIncomeSplit);
  await expect(goal).toContainText('On Track');
});

test('Over Balance warns about all Savings Goals together, and lets them be saved', async ({
  page,
  app,
}) => {
  const { groupId } = await savings(page, app);
  // Ada's quota is €2,610 of it, which leaves her €390. Mel is left with €130.
  await categoryInDatabase(app.databaseUrl, groupId, { name: 'Rent', amountCents: 348_000 });
  // A month with more left, which doesn't count.
  const past = await monthBefore(app.databaseUrl, groupId);
  await inDatabase(app.databaseUrl, (client) =>
    client.query(
      'update period_categories set amount_cents = 0 where group_id = $1 and month < $2',
      [groupId, month],
    ),
  );
  await goalInDatabase(app.databaseUrl, groupId, inFive);
  await goalInDatabase(app.databaseUrl, groupId, inFive, 'Car');
  await page.goto(`/dashboard/${groupId}`);
  await expect(page.getByRole('list', { name: 'Remaining Balance per Member' })).toContainText(
    '€390.00',
  );
  await page.goto(`/savings/${groupId}?month=${past}`);
  const sofa = card(page);
  const car = card(page, 'Car');
  // Ada saves €187.50 toward each, and €375 of €390 is fine.
  await expect(contributions(page)).toHaveText([/€187\.50$/u, /€62\.50$/u]);
  await expect(warning(sofa)).toHaveCount(0);

  await adjust(sofa);
  await sofa.getByLabel('Contribution for Ada').fill('210');

  await expect(warning(sofa)).toHaveCount(1);
  // The other card still counts what is saved.
  await expect(warning(car)).toHaveCount(0);
  await warning(sofa).click();
  await expect(page.getByRole('dialog', { name: 'Over Balance' })).toContainText(
    `What this Member saves across all Savings Goals is more than their Remaining Balance for ${monthAndYear(month)}. You can still save.`,
  );
  await page.keyboard.press('Escape');
  await sofa.getByRole('button', { name: 'Save Changes' }).click();

  await expect(sofa.getByLabel('Contribution for Ada')).toHaveCount(0);
  await expect(warning(sofa)).toHaveCount(1);
  await expect(warning(car)).toHaveCount(1);
});

test('opening Edit ends Adjust, and another Member adjusts only their own row', async ({
  page,
  app,
}) => {
  const { groupId, mel } = await savings(page, app);
  await goalInDatabase(app.databaseUrl, groupId, inFive);
  await page.reload();
  const goal = card(page);
  await adjust(goal);
  await goal.getByLabel('Contribution for Ada').fill('100');

  await chooseMenu(page, 'Edit');
  await page
    .getByRole('dialog', { name: 'Edit Savings Goal' })
    .getByRole('button', { name: 'Cancel' })
    .click();

  await expect(goal.getByRole('spinbutton')).toHaveCount(0);
  await expect(contributions(page)).toHaveText([/€187\.50$/u, /€62\.50$/u]);

  await makeOwner(app.databaseUrl, groupId, mel);
  await page.reload();
  await adjust(goal);
  await expect(goal.getByRole('spinbutton')).toHaveCount(1);
  await expect(goal.getByLabel('Contribution for Ada')).toBeVisible();
});

test('Adjust says why a Savings Goal that was deleted wasn’t saved', async ({ page, app }) => {
  const { groupId } = await savings(page, app);
  await goalInDatabase(app.databaseUrl, groupId, inFive);
  await page.reload();
  const goal = card(page);
  await adjust(goal);
  await goal.getByLabel('Contribution for Ada').fill('100');
  await inDatabase(app.databaseUrl, (client) =>
    client.query('delete from savings_goals where group_id = $1', [groupId]),
  );

  await goal.getByRole('button', { name: 'Save Changes' }).click();

  await expect(page.getByRole('alert')).toContainText(
    '"Sofa" was deleted, so its Contributions weren\'t saved.',
  );
  await expect(page.getByText('No Savings Goals found.')).toBeVisible();
});

test('the Contributions change with an income, and when a Member is removed', async ({
  page,
  app,
}) => {
  const { groupId, mel } = await savings(page, app);
  await goalInDatabase(app.databaseUrl, groupId, inFive);
  await page.reload();
  await expect(contributions(page)).toHaveText([/€187\.50$/u, /€62\.50$/u]);

  await inDatabase(app.databaseUrl, (client) =>
    client.query('update period_members set income_cents = 300000 where group_id = $1', [groupId]),
  );
  await page.getByRole('button', { name: 'Reload data' }).click();
  await expect(contributions(page)).toHaveText([/50\.0%€125\.00$/u, /50\.0%€125\.00$/u]);

  await page.getByRole('link', { name: 'Members' }).click();
  await page
    .getByRole('listitem')
    .filter({ hasText: mel })
    .getByRole('button', { name: /Remove/u })
    .click();
  const removal = page.getByRole('dialog');
  await removal.getByRole('button', { name: /^Remove/u }).click();
  await expect(removal).toBeHidden();
  await page.getByRole('link', { name: 'Savings' }).click();

  await expect(contributions(page)).toHaveText([/Ada100\.0%€250\.00$/u]);
});

test('a Savings Goal whose month has arrived is delayed, and keeps its month', async ({
  page,
  app,
}) => {
  const { groupId } = await savings(page, app);
  await goalInDatabase(app.databaseUrl, groupId, month);
  await page.reload();
  const goal = card(page);
  await expect(goal).toContainText('Delayed 1mo');
  await expect(goal).toContainText('€1,000.00/mo');
  await expect(under(goal, 'Target Date')).toContainText(monthAndYear(month));

  await chooseMenu(page, 'Edit');
  const dialog = page.getByRole('dialog', { name: 'Edit Savings Goal' });
  await expect(dialog.getByRole('button', { name: /^Target Date/u })).toContainText(
    monthAndYear(month),
  );
  await dialog.getByLabel('Name').fill('Corner sofa');
  await dialog.getByRole('button', { name: 'Save Changes' }).click();

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(under(card(page, 'Corner sofa'), 'Target Date')).toContainText(monthAndYear(month));
});

test('a Member who isn’t the Owner can change a Savings Goal, not delete it', async ({
  page,
  app,
}) => {
  const { groupId, mel } = await savings(page, app);
  await goalInDatabase(app.databaseUrl, groupId, inFive);
  await makeOwner(app.databaseUrl, groupId, mel);
  await page.reload();

  await page.getByRole('button', { name: 'Options for Sofa' }).click();

  await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Delete' })).toHaveCount(0);
});

test('a failed load has its Retry, and never says that there are none', async ({ page, app }) => {
  const { groupId } = await savings(page, app);
  const empty = page.getByText('No Savings Goals found.');
  await expect(empty).toBeVisible();
  const failingMonth = await failAnswersWith(page, inMonth);

  await page.getByRole('button', { name: 'Reload data' }).click();

  await expect(page.getByRole('alert')).toContainText("Couldn't refresh.");
  await expect(empty).toHaveCount(0);
  failingMonth.stop();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(empty).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);

  await goalInDatabase(app.databaseUrl, groupId, inFive);
  const failingGoals = await failAnswersWith(page, inGoals);
  await page.reload();
  await expect(page.getByRole('alert')).toContainText("Couldn't load the Savings Goals.");
  await expect(empty).toHaveCount(0);
  failingGoals.stop();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(card(page)).toBeVisible();
});

for (const timezoneId of ['Pacific/Honolulu', 'Pacific/Kiritimati']) {
  test.describe(`in ${timezoneId}`, () => {
    test.use({ timezoneId });

    test('the months of a Savings Goal are the ones picked', async ({ page, app }) => {
      await savings(page, app);
      await page.getByRole('button', { name: 'Add your first Savings Goal' }).click();
      const dialog = page.getByRole('dialog', { name: 'New Savings Goal' });
      await dialog.getByLabel('Name').fill('Sofa');
      await dialog.getByLabel('Target (€)').fill('1000');
      await pickMonth(dialog, inFive);
      await expect(dialog.getByRole('button', { name: /^Target Date/u })).toContainText(
        monthAndYear(inFive),
      );

      await dialog.getByRole('button', { name: 'Save Savings Goal' }).click();

      await expect(under(card(page), 'Target Date')).toContainText(monthAndYear(inFive));
      await page.reload();
      await expect(under(card(page), 'Target Date')).toContainText(monthAndYear(inFive));
      await expect(under(card(page), 'Projected Date')).toContainText(
        monthAndYear(monthAfter(month, 4)),
      );
    });
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('Savings is a tab, with a round button to add one', async ({ page, app }) => {
    const { groupId } = await savings(page, app);
    const name = 'A corner sofa and two armchairs for the living room';
    await goalInDatabase(app.databaseUrl, groupId, inFive, name);
    await page.goto(`/dashboard/${groupId}`);

    await page
      .getByRole('navigation', { name: 'Tabs' })
      .getByRole('link', { name: 'Savings' })
      .click();

    await expect(heading(page, 'Savings Goals')).toBeVisible();
    // The card fits the screen.
    const box = await card(page, name).boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390);
    await page.getByRole('button', { name: 'Add Savings Goal' }).click();
    await expect(page.getByRole('dialog', { name: 'New Savings Goal' })).toBeVisible();
  });
});
