// For database tests that open the links the app emails. Import it only from
// them: it loads the app, which reads its settings on import.
import { handleAuthRequest } from '../src/server/auth.ts';

interface Opened {
  /** Where the link sends the browser. */
  location: string;
  /** The headers of the browser afterwards. */
  cookies: Headers;
}

/** Opens a link the way a browser that has never seen the app would. */
export async function openLink(link: string): Promise<Opened> {
  const response = await handleAuthRequest(new Request(link));
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');
  return { location: response.headers.get('location') ?? '', cookies: new Headers({ cookie }) };
}
