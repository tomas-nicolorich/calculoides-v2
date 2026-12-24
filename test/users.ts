// For database tests that need someone to be logged in. Import it only from
// them: it loads the app, which reads its settings on import.
import { readSettings } from '../src/settings/settings.ts';
import { handleAuthRequest } from '../src/server/auth.ts';
import { logIn, signUp } from '../src/server/accounts.ts';
import { linkSentTo } from './outbox.ts';
import { visitor } from './visitor.ts';

/** The folder that test/database-setup.ts set up for this file. */
function outboxFolder(): string {
  const { email } = readSettings();
  if (!('outbox' in email)) {
    throw new Error('Tests save their emails to a folder.');
  }
  return email.outbox;
}

export const outbox = outboxFolder();

/** Logs in from a browser of its own. */
export function logInAs(email: string, password: string): ReturnType<typeof logIn> {
  return logIn({ email, password }, visitor());
}

/** Signs up and opens the emailed link. Returns the headers of the logged-in browser. */
export async function signedIn(name: string, email: string): Promise<Headers> {
  await signUp({ name, email, password: 'correct horse battery' }, visitor());
  const response = await handleAuthRequest(new Request(await linkSentTo(outbox, email)));
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');
  return new Headers({ cookie });
}
