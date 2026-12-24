// A stand-in for the live app, for tests of the deploy command.
import { once } from 'node:events';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { onTestFinished } from 'vitest';

/**
 * Answers with the version in the folder's file `live`. While there is a file
 * `no-database`, its health check fails. Returns its address.
 */
export async function liveApp(folder: string): Promise<string> {
  const server = createServer((request, response) => {
    const live = join(folder, 'live');
    if (request.url === '/login') {
      response.end('<h1>Sign In</h1>');
    } else if (existsSync(join(folder, 'no-database'))) {
      response.writeHead(503).end();
    } else {
      response.end(existsSync(live) ? readFileSync(live) : 'older');
    }
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  onTestFinished(() => {
    server.close();
  });
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('No port.');
  }
  return `http://127.0.0.1:${address.port}`;
}
