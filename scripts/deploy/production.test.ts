import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { replaceCommands } from '../../test/commands.ts';
import { readProduction } from './production.ts';

const direct =
  'postgresql://app:made-up@ep-made-up-1.eu-central-1.aws.neon.tech/calculoides?sslmode=verify-full';
const pooled = direct.replace('ep-made-up-1.', 'ep-made-up-1-pooler.');

const complete = {
  DATABASE_URL_UNPOOLED: direct,
  DATABASE_URL: pooled,
  BETTER_AUTH_URL: 'https://example.vercel.app',
};

/** A vault with one file per field. A missing file is a field that can't be read. */
async function vaultWith(fields: Record<string, string>): Promise<void> {
  const folder = await replaceCommands({
    omawarden: `[ "$1 $2 $3 $4" = "vault get calculoides-production --field" ] || exit 2
[ -e "$here/$5" ] || { echo "Vault is locked" >&2; exit 1; }
cat "$here/$5"`,
  });
  await Promise.all(
    Object.entries(fields).map(([name, value]) =>
      writeFile(join(folder, `custom.${name}`), `${value}\n`),
    ),
  );
}

it('reads the addresses from the vault', async () => {
  await vaultWith(complete);

  expect(readProduction()).toStrictEqual({
    url: 'https://example.vercel.app',
    directDatabaseUrl: direct,
  });
});

it('says why the vault could not be read', async () => {
  await vaultWith({});

  expect(() => readProduction()).toThrow(/Is the vault unlocked\?\nVault is locked/u);
});

it.each([
  ['the pooled address for migrations', { DATABASE_URL_UNPOOLED: pooled }, 'the pooled address'],
  ['the direct address for the app', { DATABASE_URL: direct }, 'not the pooled address'],
  [
    'two databases',
    { DATABASE_URL: pooled.replace('made-up-1', 'made-up-2') },
    'not the pooled address',
  ],
  [
    'an address without sslmode=verify-full',
    { DATABASE_URL_UNPOOLED: direct.replace('verify-full', 'require') },
    'DATABASE_URL_UNPOOLED in the vault must have sslmode=verify-full',
  ],
  [
    'an address with a second sslmode',
    { DATABASE_URL: `${pooled}&sslmode=require` },
    'DATABASE_URL in the vault must have sslmode=verify-full',
  ],
  [
    'another region',
    { DATABASE_URL_UNPOOLED: direct.replace('eu-central-1', 'us-east-2') },
    'Frankfurt',
  ],
  ['no address at all', { DATABASE_URL_UNPOOLED: 'made-up' }, 'is not an address'],
  ['an http app', { BETTER_AUTH_URL: 'http://example.vercel.app' }, 'BETTER_AUTH_URL'],
  ['a slash after the host', { BETTER_AUTH_URL: 'https://example.vercel.app/' }, 'BETTER_AUTH_URL'],
])('refuses %s, without showing a password', async (_, fields, message) => {
  await vaultWith({ ...complete, ...fields });

  expect(() => readProduction()).toThrow(message);
  expect(() => readProduction()).not.toThrow('made-up@');
});
