// Checks what .vercelignore keeps off Vercel. Its header says why it exists. Git
// applies its rules here, because they are written the same way as Git's.
import { spawnSync } from 'node:child_process';
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';

const project = fileURLToPath(new URL('../..', import.meta.url));
let folder = '';

/** Runs Git. `check-ignore` exits with 1 when it ignores none of the paths. */
function git(...args: string[]): string {
  const { status, stdout, stderr, error } = spawnSync(
    'git',
    ['-c', 'core.excludesFile=/dev/null', ...args],
    { cwd: folder, encoding: 'utf8' },
  );
  if (status !== 0 && status !== 1) {
    throw new Error(`git ${args[0]} failed. ${error?.message ?? stderr.trim()}`);
  }
  return stdout;
}

/** The paths among these that a deploy would leave behind. */
function leftBehind(paths: string[]): string[] {
  return git('check-ignore', '--no-index', ...paths)
    .split('\n')
    .filter((path) => path !== '');
}

async function patterns(file: string): Promise<string[]> {
  const text = await readFile(join(project, file), 'utf8');
  // Comments and blank lines ignore nothing.
  return text.split('\n').filter((line) => line !== '' && !line.startsWith('#'));
}

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'calculoides-upload-'));
  git('init', '--quiet');
  await copyFile(join(project, '.vercelignore'), join(folder, '.gitignore'));
});

afterAll(async () => {
  await rm(folder, { recursive: true, force: true });
});

it('never uploads database addresses, real answers, emails or other checkouts', () => {
  const local = [
    '.env',
    '.env.import',
    'import-answers.json',
    '.emails/someone.html',
    '.check/failures.log',
    '.claude/settings.local.json',
    '.claude/worktrees/agent/.env.import',
  ];

  expect(leftBehind(local)).toStrictEqual(local);
});

it('uploads what the build needs', () => {
  const needed = [
    'package.json',
    'bun.lock',
    'vercel.json',
    'vite.config.ts',
    'src/router.tsx',
    'src/email/send.tsx',
    'public/favicon.svg',
  ];

  expect(leftBehind(needed)).toStrictEqual([]);
});

it('leaves behind everything that Git ignores', async () => {
  // A pattern is also a path that it matches.
  const ignoredByGit = await patterns('.gitignore');

  expect(leftBehind(ignoredByGit)).toStrictEqual(ignoredByGit);
});
