// Compares each User's password hash. No hash is ever part of a message.
import type { NewData } from './new-database.ts';
import type { RowNames } from './rows.ts';

// Better Auth's own hashes: a salt and a key, as hex.
const scryptHash = /^[0-9a-f]{32}:[0-9a-f]{128}$/u;

/**
 * A hash must be the old app's. One that has become scrypt is the exception,
 * because the app does that at a User's first login.
 */
export function comparePasswords(
  hashes: ReadonlyMap<string, string>,
  accounts: NewData['accounts'],
  names: RowNames,
) {
  const differences: string[] = [];
  const changed: string[] = [];
  for (const { providerId, accountId, userId, password } of accounts) {
    const old = hashes.get(userId);
    // An account that shouldn't be there is reported as a row of its own.
    if (providerId !== 'credential' || accountId !== userId || old === undefined) {
      continue;
    }
    const whose = `The password of the User ${names.label(userId)}`;
    if (password !== null && scryptHash.test(password)) {
      changed.push(`${whose} changed since the import: it is now stored as scrypt.`);
    } else if (password !== old) {
      differences.push(`${whose} isn't stored as the old app's hash.`);
    }
  }
  return { differences, changed };
}
