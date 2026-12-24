// Checks, migrates and deploys production. Tomas runs it with `bun run deploy`.
import { fileURLToPath } from 'node:url';
import { readProduction } from './deploy/production.ts';
import { deploy } from './deploy/steps.ts';

try {
  const folder = fileURLToPath(new URL('..', import.meta.url));
  await deploy({ folder, readProduction, pause: 5000 });
} catch (error) {
  const { message, cause } = error instanceof Error ? error : new Error(String(error));
  const reason = cause instanceof Error ? `\n${cause.message}` : '';
  process.stderr.write(`\nStopped. ${message}${reason}\n`);
  process.exitCode = 1;
}
