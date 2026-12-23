// In a module of its own: the route splits into files of their own the code that
// writes this and the code that reads it, and they have to share one value.
import { fetchCurrentUser } from '../../server/accounts.functions.ts';

type User = NonNullable<Awaited<ReturnType<typeof fetchCurrentUser>>>;

/** What the menus show of the User. */
export type ShownUser = Pick<User, 'name' | 'email'>;

// Only the browser sets it: it is called from an effect, which the server never runs.
let rememberedUser: User | null = null;

export function rememberUser(user: User): void {
  rememberedUser = user;
}

/**
 * A check that fails, without a connection or on the server, says nothing about
 * the login. Only an answer of "nobody" ends it. So moving between screens keeps
 * the remembered User, and each screen shows what it has, with its own error and
 * Retry (see "Error and loading behaviour"). Server functions check the login
 * themselves, so this opens nothing.
 */
export async function askWhoIsLoggedIn(): Promise<User | null> {
  try {
    return await fetchCurrentUser();
  } catch (error) {
    if (rememberedUser === null) {
      throw error;
    }
    return rememberedUser;
  }
}
