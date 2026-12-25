// Moves people, passwords, Groups, categories and Savings Goals from the old
// app's database into an empty new one. Tomas runs it with `bun run import`,
// after the new database is migrated.
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { readMoveAddresses } from '../src/settings/settings.ts';
import { readAnswers } from './import/answers.ts';
import { importData } from './import/import-data.ts';
import { report } from './import/report.ts';

const say = (text: string) => process.stdout.write(`${text}\n`);

/** Why it stopped. A failed connection can have a code and no message. */
function reason(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  return error.message || ('code' in error ? String(error.code) : error.name);
}

try {
  const { oldDatabaseUrl, newDatabaseUrl } = readMoveAddresses();
  const defaultAnswers = fileURLToPath(new URL('../import-answers.json', import.meta.url));
  const [answersPath = defaultAnswers] = process.argv.slice(2);
  const answers = readAnswers(answersPath);
  // Only the hosts: an address holds its password.
  say(`Reads ${new URL(oldDatabaseUrl).host}, writes ${new URL(newDatabaseUrl).host}.`);
  const from = new Pool({ connectionString: oldDatabaseUrl, max: 1 });
  const to = new Pool({ connectionString: newDatabaseUrl, max: 1 });
  try {
    const result = await importData({ from, to, answers });
    say(report(result, answers, answersPath));
    if (result.outcome === 'stopped') {
      process.exitCode = 1;
    }
  } finally {
    await Promise.all([from.end(), to.end()]);
  }
} catch (error) {
  process.stderr.write(`\nStopped. ${reason(error)}\n`);
  process.exitCode = 1;
}
