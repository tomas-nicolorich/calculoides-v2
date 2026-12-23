// In a module of its own: the route splits into files of their own the code that
// writes this and the code that reads it, and they have to share one value.
import { fetchCurrentUser } from '../../server/accounts.functions.ts';

type User = NonNullable<Awaited<ReturnType<typeof fetchCurrentUser>>>;

/** What the menus show of the User. */
export type ShownUser = Pick<User, 'name' | 'email'>;

// Only the browser sets it: it is called from an effect, which the server never runs.
let shown: User | null = null;

export function rememberUser(user: User): void {
  shown = user;
}

/** Without a connection, moving between screens keeps the User already on screen. */
export async function askWhoIsLoggedIn(): Promise<User | null> {
  try {
    return await fetchCurrentUser();
  } catch (error) {
    if (shown === null) {
      throw error;
    }
    return shown;
  }
}
