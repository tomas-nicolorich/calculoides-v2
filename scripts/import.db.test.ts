// The import as Tomas runs it.
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { answers, countNewRows, databases, disconnect } from '../test/import.ts';
import { old } from '../test/old-database.ts';

const script = fileURLToPath(new URL('import.ts', import.meta.url));
const folder = await mkdtemp(join(tmpdir(), 'calculoides-import-'));

afterAll(() => rm(folder, { recursive: true, force: true }));
afterEach(disconnect);

/** An answers file as Tomas writes it. */
async function answersFile(name: string): Promise<string> {
  const path = join(folder, name);
  const categories = Object.fromEntries(answers.categories);
  await writeFile(path, JSON.stringify({ demoGroup: answers.demoGroup, categories }));
  return path;
}

/** Runs the script as `bun run import` does, with only the two addresses set. */
function run(oldUrl: string, newUrl: string, file: string) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, file], {
    encoding: 'utf8',
    env: { OLD_DATABASE_URL: oldUrl, NEW_DATABASE_URL: newUrl },
  });
  return { status, output: `${stdout}${stderr}` };
}

/** Neither an address nor anything that looks like a password hash. */
function expectNoSecrets(output: string): void {
  expect(output).not.toContain('postgres://');
  expect(output).not.toContain('$2');
}

describe('running the import', () => {
  it('lists the restricted categories and writes nothing without an answers file', async () => {
    const made = await databases();

    const { status, output } = run(made.oldUrl, made.newUrl, join(folder, 'missing.json'));

    expect(status).toBe(1);
    const { host } = new URL(made.oldUrl);
    expect(output).toContain(`Reads ${host}, writes ${host}.`);
    expect(output).toContain('Nothing was written');
    expect(output).toContain(`Flat (${old.groups.flat})`);
    expect(output).toContain(`Demo (${old.groups.demo})`);
    expect(output).toContain(`Groceries in Flat (${old.categories.groceries})
  Linked: Ada (ada@example.com), ben.berg (ben.berg@example.com)
  Left out: cleo (cleo@example.com), Finn (finn@example.com)
  Suggestion: only these`);
    expect(output).toContain(`"${old.categories.internet}": "everyone"`);
    expectNoSecrets(output);
    await expect(countNewRows(made.to)).resolves.toBe(0);
  });

  it('imports with the answers, and says what moved and what stayed behind', async () => {
    const made = await databases();

    const { status, output } = run(made.oldUrl, made.newUrl, await answersFile('full.json'));

    expect(status).toBe(0);
    expect(output).toContain(
      '2 Groups, 5 Users (4 with a password), 6 Members, 4 Budget Categories, 2 Savings Goals, 1 customised Contribution.',
    );
    expect(output).toContain(`Demo (${old.groups.demo}), the Demo Group, which stays behind`);
    expect(output).toContain('Users only in the Demo Group, who stay behind:\n- Dora (dora@');
    expect(output).toContain('Logins without a User, which stay behind:\n- gus@example.com');
    expect(output).toContain('Users without a password, who move:\n- Finn (finn@example.com)');
    // Each by name and email: after a signup with it, the old password still works.
    expect(output).toContain(
      'Users whose email is not confirmed, who move:\n- cleo (cleo@example.com)\n- Finn (finn@example.com)',
    );
    expectNoSecrets(output);
  });

  it('says why it cannot run, without the address', async () => {
    const made = await databases();
    const elsewhere = 'postgres://reader:hunter2@db.made-up.example.com/postgres';

    const { status, output } = run(elsewhere, made.newUrl, await answersFile('other.json'));

    expect(status).toBe(1);
    expect(output).toContain('OLD_DATABASE_URL is remote, so it needs sslmode=verify-full.');
    expect(output).not.toContain('hunter2');
  });

  it('says why a database could not be reached', async () => {
    const made = await databases();
    const unreachable = 'postgres://postgres:hunter2@localhost:1/postgres';

    const { status, output } = run(made.oldUrl, unreachable, await answersFile('down.json'));

    expect(status).toBe(1);
    expect(output).toContain('ECONNREFUSED');
    expect(output).not.toContain('hunter2');
  });
});
