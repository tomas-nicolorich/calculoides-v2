// Runs real Git and real migrations. Vercel, the check and the live app are stand-ins.
import { existsSync, readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Client } from 'pg';
import { expect, inject, it } from 'vitest';
import { checkout, git } from '../../test/checkout.ts';
import { replaceCommands } from '../../test/commands.ts';
import { createEmptyDatabase } from '../../test/database.ts';
import { liveApp } from '../../test/live-app.ts';
import { deploy } from './steps.ts';

// Each file in the commands' folder changes how a command behaves.
const commands = {
  bun: `echo "bun $*" >> "$here/log"
[ ! -e "$here/check-commits" ] || git commit --quiet --allow-empty -m later
[ ! -e "$here/check-fails" ]`,
  bunx: `echo "$*" >> "$here/log"
case "$*" in
  *" project inspect "*) [ ! -e "$here/no-project" ] || { echo "not found" >&2; exit 1; } ;;
  *" inspect "*)
    [ -e "$here/previous" ] || { echo "Error: Can't find the deployment" >&2; exit 1; }
    cat "$here/previous" ;;
  *" deploy "*)
    [ ! -e "$here/deploy-fails" ] || exit 1
    for last in "$@"; do :; done
    [ -e "$here/not-promoted" ] || printf %s "\${last#APP_VERSION=}" > "$here/live" ;;
esac`,
};

async function query(url: string, sql: string): Promise<unknown[]> {
  const client = new Client({ connectionString: url });
  await client.connect();
  const { rows } = await client.query<Record<string, unknown>>(sql);
  await client.end();
  return rows;
}

interface Setup {
  folder: string;
  databaseUrl: string;
  /** Makes a command behave differently. */
  given: (name: string, content?: string) => Promise<void>;
  run: () => Promise<void>;
  /** What was run, one command per line. */
  log: () => string;
}

async function setUp(): Promise<Setup> {
  const commandFolder = await replaceCommands(commands);
  const folder = await checkout();
  const databaseUrl = await createEmptyDatabase(inject('databaseRun'));
  const url = await liveApp(commandFolder);
  const log = join(commandFolder, 'log');
  return {
    folder,
    databaseUrl,
    given: (name, content = '') => writeFile(join(commandFolder, name), content),
    run: () =>
      deploy({ folder, readProduction: () => ({ url, directDatabaseUrl: databaseUrl }), pause: 1 }),
    log: () => (existsSync(log) ? readFileSync(log, 'utf8') : ''),
  };
}

const tables = `select 1 from pg_tables where schemaname = 'public'`;
const previous = JSON.stringify({ name: 'calculoides-v2', url: 'older-version.vercel.app' });

it('checks, migrates, deploys the commit with EMAIL_RECIPIENTS=everyone, and confirms it', async () => {
  const { folder, databaseUrl, run, log } = await setUp();

  await run();

  const commit = git(folder, 'rev-parse', 'HEAD');
  const lines = log().trim().split('\n');
  expect(lines.slice(-2)).toStrictEqual([
    'bun run check',
    `vercel@69.10.0 deploy --prod --project calculoides-v2 --env EMAIL_RECIPIENTS=everyone --env APP_VERSION=${commit}`,
  ]);
  await expect(query(databaseUrl, 'select * from users')).resolves.toStrictEqual([]);
});

it('stops before the check when the checkout is not a clean main that matches GitHub', async () => {
  const { folder, run, log } = await setUp();

  await writeFile(join(folder, 'new.txt'), '');
  await expect(run()).rejects.toThrow('uncommitted changes');

  git(folder, 'add', '.');
  git(folder, 'commit', '--quiet', '-m', 'not pushed');
  await expect(run()).rejects.toThrow('not the same as on GitHub');

  git(folder, 'push', '--quiet', 'origin', 'main');
  git(folder, 'reset', '--quiet', '--keep', 'HEAD~1');
  await expect(run()).rejects.toThrow('not the same as on GitHub');

  git(folder, 'switch', '--quiet', '--create', 'other');
  await expect(run()).rejects.toThrow('Switch to main');
  expect(log()).toBe('');
});

it.each([
  ['the check fails', 'check-fails', 'The check failed'],
  ['main changes during the check', 'check-commits', 'not the same as on GitHub'],
  ['Vercel has no such project', 'no-project', "can't find the project"],
])('migrates and deploys nothing when %s', async (_, name, message) => {
  const { databaseUrl, given, run, log } = await setUp();
  await given(name);

  await expect(run()).rejects.toThrow(message);

  await expect(query(databaseUrl, tables)).resolves.toStrictEqual([]);
  expect(log()).not.toContain('deploy');
});

it('refuses an address that belongs to another project', async () => {
  const { given, run, log } = await setUp();
  await given('previous', JSON.stringify({ name: 'calculoides', url: 'old-app.vercel.app' }));

  await expect(run()).rejects.toThrow('belongs to another Vercel project');

  expect(log()).not.toContain('deploy');
});

it('deploys nothing when a migration fails, and keeps none of it', async () => {
  const { databaseUrl, run, log } = await setUp();
  // In the way of the last migration's table.
  await query(databaseUrl, 'create table attempts (made_up text)');

  await expect(run()).rejects.toThrow('A migration failed. Nothing was deployed');

  await expect(query(databaseUrl, tables)).resolves.toHaveLength(1);
  expect(log()).not.toContain('deploy');
});

it.each([
  ["the app doesn't reach its database", 'no-database', "doesn't reach its database"],
  ['the new version is not live', 'not-promoted', 'The new version is not the live one'],
  ['Vercel fails', 'deploy-fails', 'Vercel reported a failure'],
])('shows the way back without taking it when %s', async (_, name, message) => {
  const { given, run, log } = await setUp();
  await given('previous', previous);
  await given(name);

  const running = run();

  await expect(running).rejects.toThrow(message);
  await expect(running).rejects.toThrow('vercel@69.10.0 rollback older-version.vercel.app');
  expect(log()).not.toContain('rollback');
});

it('says that the first deploy has no version to return to', async () => {
  const { given, run } = await setUp();
  await given('no-database');

  await expect(run()).rejects.toThrow('there is no previous version');
});
