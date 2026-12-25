// Compares each User's password hash. No hash is ever part of a message.
import type { NewData } from './new-database.ts';
import type { RowNames } from './rows.ts';

// A whole bcrypt hash: the version, a cost from 4 to 31, then salt and hash.
const wholeHash = /^\$2[aby]\$(?:0[4-9]|[12]\d|3[01])\$[./\dA-Za-z]{53}$/u;

/**
 * Every hash must be a bcrypt hash, and the new database must hold the old app's.
 * The app makes one scrypt at its User's first login, so the comparison runs
 * before anyone logs in: it could not tell that scrypt hash from one of another
 * password.
 */
export function comparePasswords(
  hashes: ReadonlyMap<string, string>,
  accounts: NewData['accounts'],
  names: RowNames,
): string[] {
  const whose = (userId: string) => `The password of the User ${names.label(userId)}`;
  const malformed = [...hashes]
    .filter(([, hash]) => !wholeHash.test(hash))
    .map(([userId]) => `${whose(userId)} isn't a bcrypt hash in the old database.`);
  const changed = accounts.flatMap(({ providerId, accountId, userId, password }) => {
    const old = hashes.get(userId);
    // An account that shouldn't be there is reported as a row of its own.
    if (providerId !== 'credential' || accountId !== userId || old === undefined) {
      return [];
    }
    return password === old ? [] : [`${whose(userId)} isn't stored as the old app's hash.`];
  });
  return [...malformed, ...changed];
}
