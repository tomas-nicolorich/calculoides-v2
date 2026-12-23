// For database tests that need someone to be logged in. Import it only from
// them: it loads the app, which reads its settings on import.
import { readSettings } from '../src/settings/settings.ts';
import { handleAuthRequest } from '../src/server/auth.ts';
import { signUp } from '../src/server/accounts.ts';
import { linkSentTo } from './outbox.ts';
import { visitor } from './visitor.ts';

/** Signs up and opens the emailed link. Returns the headers of the logged-in browser. */
export async function signedIn(name: string, email: string): Promise<Headers> {
  const { email: settings } = readSettings();
  if (!('outbox' in settings)) {
    throw new Error('Tests save their emails to a folder.');
  }
  await signUp({ name, email, password: 'correct horse battery' }, visitor());
  const response = await handleAuthRequest(new Request(await linkSentTo(settings.outbox, email)));
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');
  return new Headers({ cookie });
}
