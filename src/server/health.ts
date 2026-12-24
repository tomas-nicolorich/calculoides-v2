import { database } from '../database/database.ts';
import { users } from '../database/schema.ts';
import { readSettings } from '../settings/settings.ts';
import { logFailure } from './errors.ts';

/** Whether the app reaches its own tables, and which version it is. */
export async function answerHealth(): Promise<Response> {
  const headers = { 'cache-control': 'no-store' };
  try {
    await database.select({ id: users.id }).from(users).limit(1);
    return new Response(readSettings().version, { headers });
  } catch (error) {
    logFailure('The health check failed.', error);
    return new Response(null, { status: 503, headers });
  }
}
