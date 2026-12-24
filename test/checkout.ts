// A Git checkout of its own, for tests of commands that look at one.
import { spawnSync } from 'node:child_process';
import { cp } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { vi } from 'vitest';
import { temporaryFolder } from './commands.ts';

const migrations = fileURLToPath(new URL('../drizzle', import.meta.url));

export function git(folder: string, ...args: string[]): string {
  const { status, stdout, stderr } = spawnSync('git', args, { cwd: folder, encoding: 'utf8' });
  if (status !== 0) {
    throw new Error(stderr);
  }
  return stdout.trim();
}

/** A clean `main` that matches its remote, with the project's migrations. */
export async function checkout(): Promise<string> {
  const folder = await temporaryFolder();
  const remote = await temporaryFolder();
  // The developer's own settings, such as signed commits, stay out of it.
  vi.stubEnv('GIT_CONFIG_GLOBAL', '/dev/null');
  git(remote, 'init', '--quiet', '--bare', '--initial-branch=main');
  git(folder, 'init', '--quiet', '--initial-branch=main');
  git(folder, 'config', 'user.name', 'Ada');
  git(folder, 'config', 'user.email', 'ada@example.com');
  git(folder, 'remote', 'add', 'origin', remote);
  await cp(migrations, join(folder, 'drizzle'), { recursive: true });
  git(folder, 'add', '.');
  git(folder, 'commit', '--quiet', '-m', 'first');
  git(folder, 'push', '--quiet', 'origin', 'main');
  return folder;
}
