// Starts the production build, for the fixture in app.ts.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { createInterface } from 'node:readline';
import type { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import type { ClockSetting } from './clock.ts';

const server = fileURLToPath(new URL('../.output/server/index.mjs', import.meta.url));
const clock = new URL('clock.ts', import.meta.url);

export interface RunningApp {
  url: string;
  databaseUrl: string;
  /** Where its emails are saved. */
  outbox: string;
  /** What it has written to stderr so far. */
  errors: () => string;
  /** Makes the app's "now" that instant, or the real one again with no instant. */
  setClock: (instant?: string) => Promise<void>;
  stop: () => Promise<void>;
}

/** The app's auth address has to name its port before it starts. */
async function freePort(): Promise<number> {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const address = probe.address();
  probe.close();
  await once(probe, 'close');
  if (address === null || typeof address === 'string') {
    throw new Error('No free port.');
  }
  return address.port;
}

async function listening(output: Readable): Promise<void> {
  const lines = createInterface({ input: output, signal: AbortSignal.timeout(20_000) });
  for await (const line of lines) {
    if (line.includes('Listening on:')) {
      // Keep draining, so that the app never blocks on a full pipe.
      output.resume();
      return;
    }
  }
  throw new Error('The app did not say where it listens.');
}

export async function startApp(databaseUrl: string, outbox: string): Promise<RunningApp> {
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;
  const app = spawn(process.execPath, ['--import', clock.href, server], {
    env: {
      DATABASE_URL: databaseUrl,
      BETTER_AUTH_URL: url,
      BETTER_AUTH_SECRET: 'made-up-secret-for-tests-only-0123456789',
      EMAIL_OUTBOX: outbox,
      PORT: String(port),
      HOST: '127.0.0.1',
    },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  // The types can't tell what is piped once there is a channel to the app too.
  const { stdout, stderr } = app;
  if (stdout === null || stderr === null) {
    throw new Error('The app has no output to read.');
  }
  let errors = '';
  stderr.on('data', (chunk: Buffer) => {
    errors += chunk.toString();
  });
  const stopped = once(app, 'exit');
  try {
    await listening(stdout);
  } catch (error) {
    const state = app.exitCode === null ? 'is still running' : `exited with ${app.exitCode}`;
    app.kill('SIGKILL');
    await stopped;
    throw new Error(`The app did not start on port ${port}, and ${state}.\n${errors}`, {
      cause: error,
    });
  }
  return {
    url,
    databaseUrl,
    outbox,
    errors: () => errors,
    setClock: async (instant) => {
      const moved = once(app, 'message');
      const setting: ClockSetting = instant ?? '';
      app.send(setting);
      await moved;
    },
    stop: async () => {
      // A graceful stop would wait for the browser's open connections.
      app.kill('SIGKILL');
      await stopped;
    },
  };
}
