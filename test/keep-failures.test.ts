import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { keepFailure } from './keep-failures.ts';

let folder = '';
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'calculoides-failures-'));
});
afterEach(() => rm(folder, { recursive: true, force: true }));

it('keeps earlier failures when another one follows', async () => {
  const file = join(folder, 'new', 'failures.log');
  keepFailure('seed > makes a User', ['Test timed out in 5000ms.'], file);
  keepFailure('groups > opens', ['\u001B[31mexpected 1\u001B[39m'], file);

  const text = await readFile(file, 'utf8');
  expect(text).toMatch(/^FAIL \S+ seed > makes a User\nTest timed out in 5000ms\.\n/u);
  expect(text).toMatch(/\nFAIL \S+ groups > opens\nexpected 1\n/u);
});

it('drops the oldest failures when the log is full', async () => {
  const file = join(folder, 'failures.log');
  keepFailure('first', ['x'.repeat(1_000_000)], file);
  keepFailure('last', ['y'], file);

  const text = await readFile(file, 'utf8');
  expect(text).toHaveLength(1_000_000);
  expect(text).not.toContain('first');
  expect(text).toContain(' last\ny\n');
});
