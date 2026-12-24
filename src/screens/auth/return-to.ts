// A User whose login expired logs in and returns to the screen they were on. The
// login page's address carries it, as `next`.

/** Where a login leads when it has nowhere to return to. */
const home = '/groups';

/** Any origin does: it only shows whether a path stays on the one it is read on. */
const here = 'https://app.invalid';

/** What the login page is told, so that it can lead back to `screen`. */
export function returnTo(screen: string): { next?: string } {
  return screen === home ? {} : { next: screen };
}

export function loginAddress(screen: string): string {
  const query = new URLSearchParams(returnTo(screen)).toString();
  return query === '' ? '/login' : `/login?${query}`;
}

/** `next` comes from the address bar, so only a path within the app is followed. */
export function pathAfterLogin(next?: string): string {
  if (next === undefined || !next.startsWith('/')) {
    return home;
  }
  const url = new URL(next, here);
  // A path that starts with two slashes would name another site when followed.
  return url.origin === here && !url.pathname.startsWith('//')
    ? `${url.pathname}${url.search}${url.hash}`
    : home;
}
