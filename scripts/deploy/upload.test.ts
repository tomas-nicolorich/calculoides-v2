// `vercel deploy` uploads the folder it runs in and doesn't read .gitignore, so
// .vercelignore is what keeps local files on this machine. Git applies its rules
// here, which are written the same way.
import { spawnSync } from 'node:child_process';
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';

const project = fileURLToPath(new URL('../..', import.meta.url));
let folder = '';

function git(...args: string[]): string {
  const { stdout } = spawnSync('git', ['-c', 'core.excludesFile=/dev/null', ...args], {
    cwd: folder,
    encoding: 'utf8',
  });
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
