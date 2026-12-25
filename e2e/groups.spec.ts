import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { APIRequestContext, Locator, Page, Request } from '@playwright/test';
import { emailsTo, invitationLinkSentTo } from '../test/outbox.ts';
import { test } from './app.ts';
import { anotherDevice, heading, password, signUpAndConfirm } from './journey.ts';

const serverFunctions = '**/_serverFn/**';
const noAccess = "This Group doesn't exist or you no longer have access";

function card(page: Page, name: string): Locator {
  return page
    .getByRole('main')
    .getByRole('link')
    .filter({ has: heading(page, name) });
}

/** Creates a Group from My Groups and waits until its card is there. */
async function createGroup(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'New Group' }).click();
  await page.getByLabel('Group Name').fill(name);
  await page.getByRole('button', { name: 'Create Group' }).click();
  await expect(card(page, name)).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
}

async function openGroup(page: Page, name: string): Promise<string> {
  await card(page, name).click();
  await expect(heading(page, name)).toBeVisible();
  return new URL(page.url()).pathname;
}

/** The labels of the menu that is on screen. */
function menu(page: Page, name: 'Primary' | 'Tabs'): Locator {
  const items = page.getByRole('navigation', { name });
  return name === 'Primary' ? items.getByRole('link') : items.locator('a, button');
}

/** The Owner of the open Group invites `email`, and `guest` joins through the link. */
async function inviteAndJoin(page: Page, guest: Page, outbox: string, email: string) {
  await menu(page, 'Primary').filter({ hasText: 'Members' }).click();
  await page.getByRole('textbox', { name: 'Email address' }).fill(email);
  await page.getByRole('button', { name: 'Send Invitation' }).click();
  await expect(page.getByRole('alert')).toHaveText(`Invitation sent to ${email}.`);

  await guest.goto(await invitationLinkSentTo(outbox, email));
  await expect(heading(guest, 'Join Flat 4B')).toBeVisible();
  await expect(guest.getByText(`Ada invited ${email}`)).toBeVisible();
  await guest.getByRole('link', { name: 'Create account' }).click();
  await expect(guest.getByLabel('Email')).toHaveValue(email);
  await guest.getByLabel('Name').fill('Grace');
  await guest.getByLabel('Password', { exact: true }).fill(password);
  await guest.getByLabel('Confirm Password', { exact: true }).fill(password);
  await guest.getByRole('button', { name: 'Sign Up' }).click();

  // Logged in without another email, and back at the Invitation.
  const income = guest.getByLabel('Your monthly income');
  await expect(income).toBeVisible();
  await expect(emailsTo(outbox, email)).resolves.toHaveLength(1);
  await guest.getByRole('button', { name: 'Join Flat 4B' }).click();
  // An empty income is not 0.
  await expect(income).toBeVisible();
  await income.fill('2500.50');
  await guest.getByRole('button', { name: 'Join Flat 4B' }).click();
  await expect(guest).toHaveURL(/\/dashboard\/[0-9a-f-]{36}$/u);
  await expect(heading(guest, 'Flat 4B')).toBeVisible();
}

test('journey 1: sign up, create a Group, invite someone and have them join', async ({
  page,
  browser,
  app,
}) => {
  await signUpAndConfirm(page, app.outbox, 'journey@example.com');
  await expect(page.getByText('You are not part of any groups yet.')).toBeVisible();
  await expect(menu(page, 'Primary')).toHaveText(['Groups', 'Profile']);

  await page.getByRole('button', { name: 'Create your first group' }).click();
  const dialog = page.getByRole('dialog', { name: 'Create New Group' });
  await expect(dialog.getByRole('button', { name: 'Create Group' })).toBeDisabled();
  await dialog.getByLabel('Group Name').fill('Flat 4B');
  await dialog.getByRole('button', { name: 'Create Group' }).click();

  await expect(dialog).toBeHidden();
  await expect(card(page, 'Flat 4B')).toContainText('owner');
  await expect(card(page, 'Flat 4B')).toContainText('1 member');
  await expect(card(page, 'Flat 4B')).toContainText('€0.00');
  await expect(card(page, 'Flat 4B').getByTitle('Ada')).toHaveText('AD');
  // The built stylesheet has all ten Member colours, not only those a Group of one needs.
  const missing = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(
      (colour) => root.getPropertyValue(`--color-member-${colour}`) === '',
    );
  });
  expect(missing).toStrictEqual([]);

  await openGroup(page, 'Flat 4B');
  await expect(page).toHaveURL(/\/dashboard\/[0-9a-f-]{36}$/u);
  await expect(menu(page, 'Primary')).toHaveText([
    'Dashboard',
    'Expenses',
    'Transfers',
    'Savings',
    'History',
    'Members',
    'Groups',
    'Profile',
  ]);
  await expect(page.getByRole('button', { name: 'Switch group' })).toHaveText('Flat 4B');

  await menu(page, 'Primary').filter({ hasText: 'Groups' }).click();
  await expect(page).toHaveURL('/groups');
  await expect(page.getByRole('button', { name: 'Switch group' })).toHaveText('Select a group');

  await openGroup(page, 'Flat 4B');
  const guest = await anotherDevice(browser, app.url);
  await inviteAndJoin(page, guest, app.outbox, 'journey-guest@example.com');

  await page.goto('/groups');
  await expect(card(page, 'Flat 4B')).toContainText('2 members');
  await expect(card(page, 'Flat 4B')).toContainText('€2,500.50');
  await guest.context().close();
});

test('trying again after a lost answer creates the Group once', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'dropped@example.com');

  // The server saves the Group, and its answer is lost on the way back.
  let lose = true;
  await page.route(serverFunctions, async (route) => {
    if (lose && route.request().method() === 'POST') {
      lose = false;
      await route.fetch();
      await route.abort();
      return;
    }
    await route.continue();
  });

  await page.getByRole('button', { name: 'New Group' }).click();
  await page.getByLabel('Group Name').fill('Only once');
  await page.getByRole('button', { name: 'Create Group' }).click();
  await expect(page.getByRole('alert')).toHaveText(
    "We couldn't confirm that this was saved. Try again.",
  );
  await expect(page.getByLabel('Group Name')).toHaveValue('Only once');

  await page.getByRole('button', { name: 'Create Group' }).click();

  await expect(page.getByRole('dialog')).toBeHidden();
  await page.reload();
  await expect(heading(page, 'Only once')).toHaveCount(1);
});

test('a save shows "Saving…" and cannot be sent or closed meanwhile', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'saving@example.com');
  const release = Promise.withResolvers<void>();
  let saves = 0;
  await page.route(serverFunctions, async (route) => {
    if (route.request().method() === 'POST') {
      saves += 1;
      await release.promise;
    }
    await route.continue();
  });

  await page.getByRole('button', { name: 'New Group' }).click();
  await page.getByLabel('Group Name').fill('Slow');
  await page.getByLabel('Group Name').press('Enter');

  await expect(page.getByRole('button', { name: 'Saving…' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  await page.getByLabel('Group Name').press('Enter');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  // Nothing looks saved yet.
  await expect(heading(page, 'Slow')).toHaveCount(0);

  release.resolve();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(card(page, 'Slow')).toBeVisible();
  expect(saves).toBe(1);
});

test('a failed load offers Retry, and older data stays on screen', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'offline@example.com');
  await createGroup(page, 'Kept');

  let requests = 0;
  await page.route(serverFunctions, async (route) => {
    requests += 1;
    await route.abort();
  });
  await page.reload();

  await expect(page.getByRole('alert')).toContainText("Couldn't load your Groups.");
  // One try, one automatic retry, and no claim that there are no Groups.
  expect(requests).toBeGreaterThanOrEqual(2);
  await expect(page.getByText('You are not part of any groups yet.')).toBeHidden();

  await page.unroute(serverFunctions);
  // The page's Retry: the Group switcher has one of its own.
  await page.getByRole('main').getByRole('button', { name: 'Retry' }).click();
  await expect(card(page, 'Kept')).toBeVisible();
  await expect(page.getByRole('alert')).toBeHidden();

  await page.route(serverFunctions, (route) => route.abort());
  await page.getByRole('button', { name: 'Reload data' }).click();
  await expect(page.getByRole('alert')).toContainText(
    "Couldn't refresh. These figures may be out of date.",
  );
  await expect(card(page, 'Kept')).toBeVisible();

  await page.unroute(serverFunctions);
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('alert')).toBeHidden();
});

test('the Group switcher offers Retry when its first load fails', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'switchless@example.com');
  await createGroup(page, 'Lost');
  await page.route(serverFunctions, (route) => route.abort());
  await page.reload();
  const sidebar = page.locator('aside');
  await expect(sidebar).toContainText("Couldn't load your Groups.");

  await page.unroute(serverFunctions);
  await sidebar.getByRole('button', { name: 'Retry' }).click();

  await expect(sidebar).not.toContainText("Couldn't load your Groups.");
  await expect(page.getByRole('button', { name: 'Switch group' })).toHaveText('Select a group');
});

test('moving between screens without a connection still offers Retry', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'tunnel@example.com');
  await createGroup(page, 'Tunnel');
  await openGroup(page, 'Tunnel');
  await page.reload();
  await expect(heading(page, 'Tunnel')).toBeVisible();

  await page.route(serverFunctions, (route) => route.abort());
  await menu(page, 'Primary').filter({ hasText: 'Groups' }).click();

  // The screen opens with what the app already has.
  await expect(page).toHaveURL('/groups');
  await expect(card(page, 'Tunnel')).toBeVisible();
  await page.getByRole('button', { name: 'Reload data' }).click();
  await expect(page.getByRole('alert')).toContainText("Couldn't refresh.");
});

declare global {
  /** The names on screen at each change to the page. */
  var namesShown: string[];
}

test('the Group switcher keeps the section and never mixes up names', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'switcher@example.com');
  await createGroup(page, 'Alpha');
  await createGroup(page, 'Beta');
  await openGroup(page, 'Alpha');

  // Beta's page has to wait for its answer, so there is time to show the wrong name.
  await page.route(serverFunctions, async (route) => {
    await new Promise((resolve) => {
      setTimeout(resolve, 400);
    });
    await route.continue();
  });
  // Records, at every change to the page, the Group the switcher names and the
  // one the page is headed with.
  await page.evaluate(() => {
    const seen: string[] = [];
    globalThis.namesShown = seen;
    new MutationObserver(() => {
      const switcher = document.querySelector('aside button[aria-label="Switch group"]');
      const title = document.querySelector('main h1')?.textContent ?? '';
      seen.push(`${switcher?.textContent ?? ''}|${title}`);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });

  const alpha = new URL(page.url()).pathname;
  await page.getByRole('button', { name: 'Switch group' }).click();
  await page.getByRole('menuitem', { name: 'Beta' }).click();

  await expect(heading(page, 'Beta')).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/[0-9a-f-]{36}$/u);
  expect(new URL(page.url()).pathname).not.toBe(alpha);
  const seen = await page.evaluate(() => globalThis.namesShown);
  // Beta's page was empty while it loaded, and no frame mixed the two.
  expect(seen).toContain('Beta|');
  expect(seen).toContain('Beta|Beta');
  expect(seen).not.toContain('Beta|Alpha');
  expect(seen).not.toContain('Alpha|Beta');
});

test('switching Group keeps the section on every other screen about a Group', async ({
  page,
  app,
}) => {
  await signUpAndConfirm(page, app.outbox, 'sections@example.com');
  await createGroup(page, 'Alpha');
  await createGroup(page, 'Beta');
  const beta = (await openGroup(page, 'Beta')).split('/').at(-1) ?? '';
  await page.goto('/groups');
  const alpha = (await openGroup(page, 'Alpha')).split('/').at(-1) ?? '';

  for (const section of ['expenses', 'transfers', 'savings', 'members']) {
    // oxlint-disable no-await-in-loop -- one section after the other
    await page.goto(`/${section}/${alpha}`);
    await page.getByRole('button', { name: 'Switch group' }).click();
    await page.getByRole('menuitem', { name: 'Beta' }).click();

    await expect(page).toHaveURL(`/${section}/${beta}`);
    await expect(page.getByRole('button', { name: 'Switch group' })).toHaveText('Beta');
    // oxlint-enable no-await-in-loop
  }
});

/** Sends a request a browser once made again, with the cookies of `browser`. */
async function replay(browser: APIRequestContext, request: Request): Promise<string> {
  const { cookie: _cookie, ...headers } = await request.allHeaders();
  const response = await browser.fetch(request.url(), {
    method: request.method(),
    headers: Object.fromEntries(Object.entries(headers).filter(([name]) => !name.startsWith(':'))),
    data: request.postData() ?? undefined,
  });
  return response.text();
}

test("nobody but its Members can read a Group, on screen or from the server's functions", async ({
  page,
  browser,
  app,
}) => {
  await signUpAndConfirm(page, app.outbox, 'private@example.com');
  await createGroup(page, 'Secret hideout');
  const path = new URL(page.url()).pathname;
  expect(path).toBe('/groups');

  // What the Owner's browser asks the server for.
  const listed = page.waitForRequest(serverFunctions);
  await page.reload();
  const list = await listed;
  const groupPath = await card(page, 'Secret hideout').getAttribute('href');
  const groupId = groupPath?.split('/').at(-1) ?? '';
  // The Group's page reads the Group, and then its month, which has its Members.
  const answerWith = (word: string) =>
    page.waitForResponse(
      async (response) =>
        response.url().includes(groupId) && (await response.text()).includes(word),
    );
  const opened = answerWith('Secret hideout');
  const counted = answerWith('isSelf');
  await openGroup(page, 'Secret hideout');
  const answer = await opened;
  const open = answer.request();
  const monthAnswer = await counted;
  const month = monthAnswer.request();

  const outsider = await browser.newContext({ baseURL: app.url });
  const outsiderPage = await outsider.newPage();
  await signUpAndConfirm(outsiderPage, app.outbox, 'outsider@example.com');
  const stranger = await browser.newContext({ baseURL: app.url });

  // The requests are good ones: the Owner's own cookies get the name back.
  for (const request of [list, open]) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- two requests, one after another
    expect(await replay(page.context().request, request)).toContain('Secret hideout');
    // oxlint-disable-next-line eslint/no-await-in-loop -- two requests, one after another
    expect(await replay(outsider.request, request)).not.toContain('Secret hideout');
    // oxlint-disable-next-line eslint/no-await-in-loop -- two requests, one after another
    const anonymous = await replay(stranger.request, request);
    expect(anonymous).not.toContain('Secret hideout');
    // A failure like any other to the browser: the reason stays in the server's log.
    expect(anonymous).toContain('Something went wrong on the server.');
    expect(app.errors()).toContain('Not logged in.');
  }
  expect(await replay(page.context().request, month)).toContain('isSelf');
  expect(await replay(outsider.request, month)).not.toContain('isSelf');
  expect(await replay(stranger.request, month)).not.toContain('isSelf');

  for (const address of [String(groupPath), `/dashboard/${randomUUID()}`, '/dashboard/nonsense']) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one tab, three visits
    await outsiderPage.goto(address);
    // oxlint-disable-next-line eslint/no-await-in-loop -- one tab, three visits
    await expect(outsiderPage.getByText(noAccess)).toBeVisible();
    // oxlint-disable-next-line eslint/no-await-in-loop -- one tab, three visits
    await expect(menu(outsiderPage, 'Primary')).toHaveText(['Groups', 'Profile']);
  }
  await outsiderPage.getByRole('button', { name: 'Go to Groups' }).click();
  await expect(outsiderPage).toHaveURL('/groups');

  const visitor = await stranger.newPage();
  await visitor.goto(String(groupPath));
  await expect(visitor).toHaveURL(`/login?next=${encodeURIComponent(String(groupPath))}`);

  await outsider.close();
  await stranger.close();
});

test('a login that expires while a screen is open leads to the login page', async ({
  page,
  app,
}) => {
  await signUpAndConfirm(page, app.outbox, 'expired@example.com');
  await page.context().clearCookies();

  await page.getByRole('button', { name: 'Reload data' }).click();

  await expect(page).toHaveURL('/login');
});

test('the sidebar collapses, and stays that way', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'sidebar@example.com');
  await createGroup(page, 'Rail');
  const sidebar = page.locator('aside');
  await expect(sidebar).toHaveCSS('width', '232px');

  await page.getByRole('button', { name: 'Collapse sidebar' }).click();

  await expect(sidebar).toHaveCSS('width', '68px');
  await page.reload();
  await expect(sidebar).toHaveCSS('width', '68px');
  // Icons only, still named, with the name in a tooltip.
  await page.getByRole('link', { name: 'Groups', exact: true }).hover();
  await expect(page.locator('div[data-rail]').getByText('Groups', { exact: true })).toBeVisible();
  await openGroup(page, 'Rail');
  await expect(menu(page, 'Primary')).toHaveCount(8);

  await page.getByRole('button', { name: 'Expand sidebar' }).click();
  await expect(sidebar).toHaveCSS('width', '232px');
  await page.reload();
  await expect(sidebar).toHaveCSS('width', '232px');
});

/** A bottom sheet spans the phone screen and sits on its lower edge. */
async function expectBottomSheet(sheet: Locator): Promise<void> {
  await expect(sheet).toBeVisible();
  // Once it has finished sliding up.
  await expect
    .poll(async () => {
      const box = await sheet.boundingBox();
      return box && [box.x, box.width, box.y + box.height];
    })
    .toStrictEqual([0, 390, 844]);
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('tabs and the More sheet, outside a Group and inside', async ({ page, app }) => {
    await signUpAndConfirm(page, app.outbox, 'phone@example.com');
    await expect(page.locator('aside')).toBeHidden();
    await expect(menu(page, 'Tabs')).toHaveText(['Groups', 'More']);

    await page.getByRole('button', { name: 'New Group' }).click();
    await expectBottomSheet(page.getByRole('dialog', { name: 'Create New Group' }));
    await page.getByRole('button', { name: 'Cancel' }).click();
    await createGroup(page, 'Pocket');

    await page.getByRole('button', { name: 'More' }).click();
    const sheet = page.getByRole('dialog', { name: 'More' });
    await expectBottomSheet(sheet);
    await expect(sheet).toContainText('Ada · phone@example.com');
    await expect(sheet.getByRole('link')).toHaveText(['Profile']);
    await sheet.getByRole('button', { name: 'Dark Mode' }).click();
    await expect(page.locator('html')).toHaveClass(/(?:^| )dark(?: |$)/u);
    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(sheet).toBeHidden();

    await openGroup(page, 'Pocket');
    const tabs = ['Dashboard', 'Records', 'Savings', 'History', 'More'];
    await expect(menu(page, 'Tabs')).toHaveText(tabs);
    await page.getByRole('button', { name: 'More' }).click();
    await sheet.getByRole('link', { name: 'Groups' }).click();
    await expect(page).toHaveURL('/groups');
    await expect(sheet).toBeHidden();

    await page.getByRole('button', { name: 'More' }).click();
    await sheet.getByRole('button', { name: 'Sign Out' }).click();
    await expect(page).toHaveURL('/login');
  });
});
