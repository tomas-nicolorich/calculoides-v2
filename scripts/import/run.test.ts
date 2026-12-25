import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// A run that never ends, while something else throws. A connection that drops
// between two queries does that.
const script = `
  import { runOnBothDatabases } from ${JSON.stringify(new URL('run.ts', import.meta.url).href)};
  await runOnBothDatabases({
    heading: () => 'Started.',
    stopped: 'STOP.',
    run: () => new Promise(() => {
      setTimeout(() => { throw new Error('Connection terminated unexpectedly'); }, 10);
      setTimeout(() => process.stdout.write('PASS'), 100);
    }),
  });
`;

describe('a crash outside of the run', () => {
  it('ends as a stop, with exit code 1', () => {
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      ['--input-type=module', '--eval', script],
      {
        encoding: 'utf8',
        env: {
          OLD_DATABASE_URL: 'postgres://reader@localhost:1/old',
          NEW_DATABASE_URL: 'postgres://writer@localhost:1/new',
        },
      },
    );

    expect(status).toBe(1);
    expect(stderr).toBe('\nSTOP. Connection terminated unexpectedly\n');
    expect(stdout).toBe('Started.\n');
  });
});
