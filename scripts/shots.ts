// Takes pictures of the app's pages with the seed's made-up data, on a throwaway
// database: `bun run shots /expenses /profile`. README.md lists the options.
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, devices } from '@playwright/test';
import type { Browser, BrowserContextOptions, Page } from '@playwright/test';
import { logIn } from '../e2e/journey.ts';
import { startApp } from '../e2e/server.ts';
import type { RunningApp } from '../e2e/server.ts';
import { createThrowawayDatabase, dropThrowawayDatabases, newRunName } from '../test/database.ts';
import { ensurePostgres } from './postgres.ts';

/** The seed's User and first Group. Its file loads the app, which Node can't run. */
const login = { email: 'ada@example.com', password: 'local-password' };
const GROUP_ID = '33333333-3333-4333-8333-333333333333';

const groupPages = new Set([
  '/dashboard',
  '/expenses',
  '/history',
  '/members',
  '/savings',
  '/transfers',
]);
const loggedOutPages = new Set(['/login', '/signup', '/forgot-password', '/reset-password']);

const phone = devices['iPhone 15'];
const screens: Record<string, BrowserContextOptions> = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: phone?.viewport ?? null, isMobile: true, hasTouch: true },
};

function run(command: string, args: string[], env = {}): void {
  const { status, stdout, stderr } = spawnSync(command, args, {
    encoding: 'utf8',
    // oxlint-disable-next-line node/no-process-env, eslint/no-restricted-properties -- the command needs the shell's PATH
    env: { ...process.env, ...env },
  });
  if (status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed.\n${stdout}${stderr}`);
  }
}

/**
 * The address to open. A Group's page leaves out the Group: `/history` is its
 * History and `/history/2026-03` one month of it.
 */
function addressOf(route: string): string {
  const [path = '', query] = route.split('?');
  const [, section = '', ...rest] = path.split('/');
  const page = groupPages.has(`/${section}`) ? ['', section, GROUP_ID, ...rest].join('/') : path;
  return query === undefined ? page : `${page}?${query}`;
}

async function takeShot(page: Page, route: string, clicks: string[], file: string): Promise<void> {
  await page.goto(addressOf(route));
  await page.waitForLoadState('networkidle');
  for (const name of clicks) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- each button may open what holds the next
    await page.getByRole('button', { name }).first().click();
  }
  await page.waitForLoadState('networkidle');
  const size = page.viewportSize();
  if (size !== null && clicks.length === 0) {
    // A full-page picture would leave the phone's tab bar in the middle of the page.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ ...size, height: Math.max(size.height, height) });
  }
  await page.screenshot({ path: file, animations: 'disabled' });
  if (size !== null) {
    await page.setViewportSize(size);
  }
}

/** Every route on one screen size and in one theme. */
async function shootAll(
  browser: Browser,
  app: RunningApp,
  { screen, theme }: { screen: string; theme: 'light' | 'dark' },
  { routes, clicks, folder }: { routes: string[]; clicks: string[]; folder: string },
): Promise<void> {
  const options = {
    ...screens[screen],
    baseURL: app.url,
    colorScheme: theme,
    extraHTTPHeaders: { 'x-vercel-forwarded-for': randomUUID() },
  };
  const visitor = await browser.newPage(options);
  const user = await browser.newPage(options);
  await logIn(user, login.email, login.password);
  await user.waitForURL('**/groups');
  for (const route of routes) {
    const page = loggedOutPages.has(route.split('?')[0] ?? '') ? visitor : user;
    const name = route.replaceAll(/[^a-z0-9]+/giu, '-').replaceAll(/^-|-$/gu, '') || 'home';
    // oxlint-disable-next-line eslint/no-await-in-loop -- the routes share a page
    await takeShot(page, route, clicks, join(folder, `${name}-${screen}-${theme}.png`));
  }
}

const { values, positionals: routes } = parseArgs({
  allowPositionals: true,
  options: {
    click: { type: 'string', multiple: true, default: [] },
    out: { type: 'string' },
    'no-build': { type: 'boolean', default: false },
  },
});
if (routes.length === 0 || !routes.every((route) => route.startsWith('/'))) {
  throw new Error('Name at least one page, such as: bun run shots /expenses');
}

if (!values['no-build']) {
  run('bun', ['run', 'build']);
}
await ensurePostgres();
const folder = resolve(values.out ?? (await mkdtemp(join(tmpdir(), 'calculoides-shots-'))));
await mkdir(folder, { recursive: true });
const emails = await mkdtemp(join(tmpdir(), 'calculoides-shots-emails-'));
const databases = newRunName();
try {
  const databaseUrl = await createThrowawayDatabase(databases);
  run('bun', ['scripts/seed.ts'], {
    DATABASE_URL: databaseUrl,
    BETTER_AUTH_URL: 'http://127.0.0.1:3000',
    BETTER_AUTH_SECRET: 'made-up-secret-for-tests-only-0123456789',
    EMAIL_OUTBOX: emails,
    RESEND_API_KEY: '',
  });
  const app = await startApp(databaseUrl, emails);
  const browser = await chromium.launch();
  try {
    const looks = Object.keys(screens).flatMap((screen) =>
      (['light', 'dark'] as const).map((theme) => ({ screen, theme })),
    );
    const wanted = { routes, clicks: values.click, folder };
    await Promise.all(looks.map((look) => shootAll(browser, app, look, wanted)));
  } finally {
    await browser.close();
    await app.stop();
  }
} finally {
  await dropThrowawayDatabases(databases);
  await rm(emails, { recursive: true, force: true });
}
process.stdout.write(`Pictures are in ${folder}\n`);
