import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseEnv } from 'node:util';
import { Client } from 'pg';

const CONTAINER = 'calculoides-postgres';
const IMAGE = 'docker.io/library/postgres:19';

const localFile = parseEnv(readFileSync(new URL('../local.env', import.meta.url), 'utf8'));

function readLocalDatabaseUrl(): string {
  const url = localFile.DATABASE_URL;
  if (url === undefined || url === '') {
    throw new Error('local.env has no DATABASE_URL.');
  }
  return url;
}

export const localDatabaseUrl = readLocalDatabaseUrl();

/** Runs Docker. Returns why it failed, or nothing if it worked. */
function docker(...args: string[]): string | null {
  const { status, stderr, error } = spawnSync('docker', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  // `error` is set when Docker could not be run at all.
  return status === 0 ? null : (error?.message ?? stderr.trim());
}

function startContainer(): void {
  if (docker('start', CONTAINER) === null) {
    return;
  }
  const { port, pathname } = new URL(localDatabaseUrl);
  const notCreated = docker(
    'run',
    '--detach',
    `--name=${CONTAINER}`,
    `--publish=127.0.0.1:${port}:5432`,
    '--env=POSTGRES_HOST_AUTH_METHOD=trust',
    `--env=POSTGRES_DB=${pathname.slice(1)}`,
    IMAGE,
  );
  if (notCreated === null) {
    return;
  }
  // Another worktree may have created it in the meantime.
  const notStarted = docker('start', CONTAINER);
  if (notStarted !== null) {
    throw new Error(`Could not start the container ${CONTAINER}.\n${notCreated}\n${notStarted}`);
  }
}

/** Why Postgres can't be reached, or nothing if it can. */
async function connectionFailure(url: string): Promise<Error | null> {
  const client = new Client({ connectionString: url });
  try {
    await client.connect();
    await client.end();
    return null;
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}

/** Starts the shared local Postgres container, if needed, and waits until it answers. */
export async function ensurePostgres(attempts = 100): Promise<void> {
  startContainer();
  const failure = await connectionFailure(localDatabaseUrl);
  if (failure === null) {
    return;
  }
  if (attempts === 0) {
    throw new Error(`Postgres in ${CONTAINER} did not answer: ${failure.message}`, {
      cause: failure,
    });
  }
  await sleep(300);
  await ensurePostgres(attempts - 1);
}
