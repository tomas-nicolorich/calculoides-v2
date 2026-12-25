// The comparison as Tomas runs it.
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { answers, databases, disconnect } from '../test/import.ts';
import { old } from '../test/old-database.ts';

const script = fileURLToPath(new URL('compare.ts', import.meta.url));
const folder = await mkdtemp(join(tmpdir(), 'calculoides-compare-'));
const answersPath = join(folder, 'answers.json');
await writeFile(
  answersPath,
  JSON.stringify({
    demoGroup: answers.demoGroup,
    categories: Object.fromEntries(answers.categories),
  }),
);

afterAll(() => rm(folder, { recursive: true, force: true }));
afterEach(disconnect);

/** Runs the script as `bun run compare` does, with only the two addresses set. */
function run(oldUrl: string, newUrl: string, file = answersPath) {
  const child = spawn(process.execPath, [script, file], {
    env: { OLD_DATABASE_URL: oldUrl, NEW_DATABASE_URL: newUrl },
  });
  let output = '';
  const collect = (data: Buffer) => {
    output += data.toString();
  };
  child.stdout.on('data', collect);
  child.stderr.on('data', collect);
  return new Promise<{ status: number | null; output: string; lastLine: string }>((resolve) => {
    child.on('close', (status) => {
      resolve({ status, output, lastLine: output.trimEnd().split('\n').at(-1) ?? '' });
    });
  });
}

/** Neither an address nor anything that looks like a password hash. */
function expectNoSecrets(output: string): void {
  expect(output).not.toContain('postgres://');
  expect(output).not.toContain('$2');
  expect(output).not.toMatch(/[0-9a-f]{32}:/u);
}

async function imported() {
  const made = await databases();
  await expect(made.import()).resolves.toMatchObject({ outcome: 'imported' });
  return made;
}

describe('running the comparison', () => {
  it('passes after an import, and lists what stayed behind', async () => {
    const { oldUrl, newUrl } = await imported();

    const { status, output, lastLine } = await run(oldUrl, newUrl);

    expect(status).toBe(0);
    expect(lastLine).toBe('PASS. The new database holds what the old one does.');
    const { host } = new URL(oldUrl);
    expect(output).toContain(`Compares ${host} with ${host}.`);
    expect(output).toContain(
      `Left behind by the import:\n- The Demo Group: Demo (${old.groups.demo})`,
    );
    expect(output).toContain('- Logins without a User: gus@example.com');
    expect(output).toContain('Periods compared:\n- Flat: ');
    expectNoSecrets(output);
  });

  it('names what differs and stops', async () => {
    const { oldUrl, newUrl, changeNew } = await imported();
    await changeNew(`update savings_goals set current_cents = 0 where id = '${old.goals.holiday}'`);
    await changeNew("update accounts set password = 'made-up' where password like '$2%'");

    const { status, output, lastLine } = await run(oldUrl, newUrl);

    expect(status).toBe(1);
    expect(output).toContain(
      `Holiday (${old.goals.holiday}): Current Amount is €0.00 in the new database, and should be €150.25.`,
    );
    expect(lastLine).toMatch(/^STOP\. Differences: \d+\. Don't switch\.$/u);
    expectNoSecrets(output);
  });

  it('stops without an answers file', async () => {
    const { oldUrl, newUrl } = await imported();

    const { status, output, lastLine } = await run(oldUrl, newUrl, join(folder, 'missing.json'));

    expect(status).toBe(1);
    expect(output).toContain('The answers file names no Demo Group.');
    expect(lastLine).toContain('STOP.');
  });

  it('stops when it cannot run, without the address', async () => {
    const { oldUrl } = await databases();
    const elsewhere = 'postgres://reader:hunter2@db.made-up.example.com/postgres';

    const { status, output } = await run(oldUrl, elsewhere);

    expect(status).toBe(1);
    expect(output).toContain('STOP. NEW_DATABASE_URL is remote, so it needs sslmode=verify-full.');
    expect(output).not.toContain('hunter2');
  });

  it('stops when a database cannot be reached', async () => {
    const { oldUrl } = await databases();
    const unreachable = 'postgres://postgres:hunter2@localhost:1/postgres';

    const { status, output, lastLine } = await run(oldUrl, unreachable);

    expect(status).toBe(1);
    expect(lastLine).toMatch(/^STOP\. .*ECONNREFUSED/u);
    expect(output).not.toContain('hunter2');
  });

  it.each([
    ['old', 'oldUrl', 'calculoides.savings_goals'],
    ['new', 'newUrl', 'savings_goals'],
  ] as const)('stops when the connection to the %s database is lost', async (_, side, table) => {
    const made = await imported();
    const { oldUrl, newUrl } = made;
    const connectionString = made[side];
    // Holds a table, so that the script waits in the middle of reading it.
    const holder = new Client({ connectionString });
    const watcher = new Client({ connectionString });
    await holder.connect();
    await watcher.connect();
    await holder.query(`begin; lock table ${table} in access exclusive mode`);

    const running = run(oldUrl, newUrl);
    await vi.waitFor(
      async () => {
        const { rowCount } = await watcher.query(
          `select pg_terminate_backend(pid) from pg_stat_activity
           where datname = current_database() and wait_event_type = 'Lock'`,
        );
        expect(rowCount).toBe(1);
      },
      { timeout: 20_000, interval: 50 },
    );
    const { status, output, lastLine } = await running;
    await Promise.all([holder.end(), watcher.end()]);

    expect(status).toBe(1);
    expect(lastLine).toContain('STOP.');
    expect(output).not.toContain('PASS');
  });
});
