// The steps of a deploy, in order. Each one stops the deploy by throwing.
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import type { Production } from './production.ts';

// Named in every command, because the old app is a project of the same Vercel account.
const PROJECT = 'calculoides-v2';
const VERCEL = ['bunx', 'vercel@69.10.0'] as const;
const ATTEMPTS = 6;

interface Deploy {
  /** The checkout to deploy. */
  folder: string;
  readProduction: () => Production;
  /** Milliseconds between two looks at the live app. */
  pause: number;
}

function say(text: string): void {
  process.stdout.write(`\n${text}\n`);
}

/** Runs a command whose output is an answer. */
function ask(folder: string, command: string, ...args: string[]): SpawnSyncReturns<string> {
  const answer = spawnSync(command, args, {
    cwd: folder,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (answer.error !== undefined) {
    throw answer.error;
  }
  return answer;
}

/** Runs a command that Tomas follows on screen. */
function succeeds(folder: string, command: string, ...args: string[]): boolean {
  return spawnSync(command, args, { cwd: folder, stdio: 'inherit' }).status === 0;
}

function git(folder: string, ...args: string[]): string {
  const { status, stdout, stderr } = ask(folder, 'git', ...args);
  if (status !== 0) {
    throw new Error(`git ${args[0]} failed.\n${stderr.trim()}`);
  }
  return stdout.trim();
}

/** The commit to deploy: a clean `main` that is the same on GitHub. */
function commitToDeploy(folder: string): string {
  if (git(folder, 'branch', '--show-current') !== 'main') {
    throw new Error('Switch to main first.');
  }
  if (git(folder, 'status', '--porcelain') !== '') {
    throw new Error('There are uncommitted changes.');
  }
  git(folder, 'fetch', '--quiet', 'origin', 'main');
  const commit = git(folder, 'rev-parse', 'HEAD');
  if (commit !== git(folder, 'rev-parse', 'FETCH_HEAD')) {
    throw new Error('main is not the same as on GitHub. Pull, or open a pull request.');
  }
  return commit;
}

function checkProject(folder: string): void {
  const [command, cli] = VERCEL;
  const { status, stderr } = ask(folder, command, cli, 'project', 'inspect', PROJECT);
  if (status !== 0) {
    throw new Error(`Vercel can't find the project ${PROJECT}.\n${stderr.trim()}`);
  }
}

/** The address of the version that is live now, or nothing before the first deploy. */
function liveVersion(folder: string, url: string): string | null {
  const [command, cli] = VERCEL;
  const { host } = new URL(url);
  const { status, stdout, stderr } = ask(folder, command, cli, 'inspect', host, '--json');
  if (status !== 0) {
    if (stderr.includes("Can't find the deployment")) {
      return null;
    }
    throw new Error(`Vercel didn't say which version is live.\n${stderr.trim()}`);
  }
  const parsed: unknown = JSON.parse(stdout);
  const deployment = new Map<string, unknown>(Object.entries(parsed ?? {}));
  if (deployment.get('name') !== PROJECT) {
    throw new Error(`${host} belongs to another Vercel project, not to ${PROJECT}.`);
  }
  const address = deployment.get('url');
  if (typeof address !== 'string') {
    throw new TypeError("Vercel didn't say which version is live.");
  }
  return address;
}

async function migrateProduction(folder: string, connectionString: string): Promise<void> {
  const pool = new Pool({ connectionString, max: 1 });
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: join(folder, 'drizzle') });
  } catch (error) {
    throw new Error('A migration failed. Nothing was deployed, so the live version is the same.', {
      cause: error,
    });
  } finally {
    await pool.end();
  }
}

async function load(url: string): Promise<{ status: number; body: string }> {
  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15_000) });
  return { status: response.status, body: await response.text() };
}

/** What is wrong with the live app, or nothing. */
async function liveProblem(url: string, commit: string): Promise<string | null> {
  try {
    const login = await load(`${url}/login`);
    if (login.status !== 200 || !login.body.includes('Sign In')) {
      return `The login page doesn't load (status ${login.status}).`;
    }
    const health = await load(`${url}/api/health`);
    if (health.status !== 200) {
      return `The app doesn't reach its database (status ${health.status}).`;
    }
    return health.body === commit
      ? null
      : 'The new version is not the live one. After a rollback, Vercel waits for `vercel promote`.';
  } catch (error) {
    return `The app doesn't answer: ${error instanceof Error ? error.message : String(error)}`;
  }
}

/** Looks a few times, because a new version can take a moment to answer. */
async function confirmLive(
  url: string,
  commit: string,
  pause: number,
  attempts = ATTEMPTS,
): Promise<string | null> {
  const problem = await liveProblem(url, commit);
  if (problem === null || attempts === 1) {
    return problem;
  }
  await sleep(pause);
  return confirmLive(url, commit, pause, attempts - 1);
}

function wayBack(previous: string | null): string {
  if (previous === null) {
    return 'This was the first deploy, so there is no previous version to return to.';
  }
  return [
    'To return to the previous version, run:',
    `  ${VERCEL.join(' ')} rollback ${previous}`,
    'The database keeps its new migrations. After a rollback, a later deploy goes live only once',
    `you run \`${VERCEL.join(' ')} promote\` with its address.`,
  ].join('\n');
}

export async function deploy({ folder, readProduction, pause }: Deploy): Promise<void> {
  // Everything that can stop the deploy at once comes before the long check. The vault does too,
  // because it locks with the screen.
  const commit = commitToDeploy(folder);
  const { url, directDatabaseUrl } = readProduction();
  checkProject(folder);
  const previous = liveVersion(folder, url);

  say('Checking…');
  if (!succeeds(folder, 'bun', 'run', 'check')) {
    throw new Error('The check failed. Nothing was migrated or deployed.');
  }
  if (commitToDeploy(folder) !== commit) {
    throw new Error('main changed during the check. Nothing was migrated or deployed.');
  }

  say('Migrating production…');
  await migrateProduction(folder, directDatabaseUrl);

  say('Deploying…');
  const [command, cli] = VERCEL;
  // `everyone` is set here, on the deployment itself, because this script deploys only
  // production. No vault entry or Vercel setting holds the value, so copying production's
  // settings can't bring it along. An app with a Resend key and no EMAIL_RECIPIENTS doesn't start.
  const settings = ['--env', 'EMAIL_RECIPIENTS=everyone', '--env', `APP_VERSION=${commit}`];
  const target = ['--prod', '--project', PROJECT, ...settings];
  if (!succeeds(folder, command, cli, 'deploy', ...target)) {
    throw new Error(
      `Vercel reported a failure, after the migrations ran. Look at ${url} before anything else.\n${wayBack(previous)}`,
    );
  }

  say('Looking at the live app…');
  const problem = await confirmLive(url, commit, pause);
  if (problem !== null) {
    throw new Error(`Deployed, but the live app is not right. ${problem}\n${wayBack(previous)}`);
  }
  say(`Live: ${url}`);
}
