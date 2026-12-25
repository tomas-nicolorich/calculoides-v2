// Keeps every failed test in `.check/failures.log`, so that running the tests
// again can't erase the name and the error of one that fails only sometimes.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { currentInstant } from '../src/calendar/today.ts';

const failuresLog = fileURLToPath(new URL('../.check/failures.log', import.meta.url));

/** Older failures make room, so the log never needs cleaning. */
const MOST_CHARACTERS = 1_000_000;

function logged(file: string): string {
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return '';
    }
    throw error;
  }
}

/** Adds one failed test, with its errors, to the end of the log. */
export function keepFailure(name: string, errors: string[], file = failuresLog): void {
  const entry = [`FAIL ${currentInstant().toISOString()} ${name}`, ...errors, ''].join('\n');
  const text = `${logged(file)}${stripVTControlCharacters(entry)}\n`;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text.slice(-MOST_CHARACTERS));
}
