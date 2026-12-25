// Compares each User's password hash. No hash is ever part of a message.
import type { NewData } from './new-database.ts';
import type { RowNames } from './rows.ts';

/**
 * Every hash must be the old app's. The app makes one scrypt at its User's first
 * login, so the comparison runs before anyone logs in: it could not tell that
 * scrypt hash from one of another password.
 */
export function comparePasswords(
  hashes: ReadonlyMap<string, string>,
  accounts: NewData['accounts'],
  names: RowNames,
): string[] {
  return accounts.flatMap(({ providerId, accountId, userId, password }) => {
    const old = hashes.get(userId);
    // An account that shouldn't be there is reported as a row of its own.
    if (providerId !== 'credential' || accountId !== userId || old === undefined) {
      return [];
    }
    return password === old
      ? []
      : [`The password of the User ${names.label(userId)} isn't stored as the old app's hash.`];
  });
}
