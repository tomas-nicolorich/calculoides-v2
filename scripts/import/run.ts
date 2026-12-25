// How the import and the comparison run: with the addresses of the two databases,
// the answers file, and an exit code of 1 unless they succeed.
import { fileURLToPath } from 'node:url';
import { DrizzleQueryError } from 'drizzle-orm';
import { Pool } from 'pg';
import { readMoveAddresses } from '../../src/settings/settings.ts';
import { readAnswers } from './answers.ts';
import type { Answers } from './answers.ts';

/** Why it stopped. A failed connection can have a code and no message. */
function reason(error: unknown): string {
  // Drizzle's own message is the query and its values.
  if (error instanceof DrizzleQueryError) {
    return reason(error.cause);
  }
  if (!(error instanceof Error)) {
    return String(error);
  }
  return error.message || ('code' in error ? String(error.code) : error.name);
}

interface Given {
  from: Pool;
  to: Pool;
  answers: Answers;
  answersPath: string;
}

export async function runOnBothDatabases({
  heading,
  stopped,
  run,
}: {
  /** The first line, from the hosts alone, because an address holds its password. */
  heading: (oldHost: string, newHost: string) => string;
  /** How the line begins that says why it could not run. */
  stopped: string;
  run: (given: Given) => Promise<{ text: string; succeeded: boolean }>;
}): Promise<void> {
  // Set first, so that no way of ending reads as success.
  process.exitCode = 1;
  const stop = (error: unknown) => {
    process.stderr.write(`\n${stopped} ${reason(error)}\n`);
  };
  // A connection that drops between two queries throws outside of them.
  process.on('uncaughtException', (error) => {
    stop(error);
    // oxlint-disable-next-line unicorn/no-process-exit -- whatever is still running must not go on to report success
    process.exit(1);
  });
  try {
    const { oldDatabaseUrl, newDatabaseUrl } = readMoveAddresses();
    const defaultAnswers = fileURLToPath(new URL('../../import-answers.json', import.meta.url));
    const [answersPath = defaultAnswers] = process.argv.slice(2);
    const answers = readAnswers(answersPath);
    process.stdout.write(
      `${heading(new URL(oldDatabaseUrl).host, new URL(newDatabaseUrl).host)}\n`,
    );
    const from = new Pool({ connectionString: oldDatabaseUrl, max: 1 });
    const to = new Pool({ connectionString: newDatabaseUrl, max: 1 });
    try {
      const { text, succeeded } = await run({ from, to, answers, answersPath });
      process.stdout.write(`${text}\n`);
      if (succeeded) {
        process.exitCode = 0;
      }
    } finally {
      await Promise.all([from.end(), to.end()]);
    }
  } catch (error) {
    stop(error);
  }
}
