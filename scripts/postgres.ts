import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseEnv } from 'node:util';
import { Client } from 'pg';

const CONTAINER = 'calculoides-postgres';
const IMAGE = 'docker.io/library/postgres:19';

const localFile = parseEnv(readFileSync(new URL('../local.env', import.meta.url), 'utf8'));

export const localDatabaseUrl = String(localFile.DATABASE_URL);

function docker(...args: string[]): boolean {
  return spawnSync('docker', args, { stdio: 'ignore' }).status === 0;
}

function startContainer(): void {
  if (docker('start', CONTAINER)) {
    return;
  }
  const { port, pathname } = new URL(localDatabaseUrl);
  const created = docker(
    'run',
    '--detach',
    `--name=${CONTAINER}`,
    `--publish=127.0.0.1:${port}:5432`,
    '--env=POSTGRES_HOST_AUTH_METHOD=trust',
    `--env=POSTGRES_DB=${pathname.slice(1)}`,
    IMAGE,
  );
  // Another worktree may have created it in the meantime.
  if (!created && !docker('start', CONTAINER)) {
    throw new Error(`Could not start the container ${CONTAINER}. Try: docker start ${CONTAINER}`);
  }
}

async function accepts(url: string): Promise<boolean> {
  const client = new Client({ connectionString: url });
  try {
    await client.connect();
    await client.end();
    return true;
  } catch {
    return false;
  }
}

/** Starts the shared local Postgres container, if needed, and waits until it answers. */
export async function ensurePostgres(attempts = 100): Promise<void> {
  startContainer();
  if (await accepts(localDatabaseUrl)) {
    return;
  }
  if (attempts === 0) {
    throw new Error(`Postgres in ${CONTAINER} did not answer.`);
  }
  await sleep(300);
  await ensurePostgres(attempts - 1);
}
