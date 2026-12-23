// Starts the app for development, and shares it with your Tailscale devices if Tailscale is running.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'vite';
import type { InlineConfig, Logger } from 'vite';

const PORT = 3000;

/** This machine's HTTPS name on the tailnet, or nothing if it can't be shared. */
function tailscaleHost(): string | null {
  const { status, stdout } = spawnSync('tailscale', ['status', '--json'], { encoding: 'utf8' });
  if (status !== 0) {
    return null;
  }
  const parsed: unknown = JSON.parse(stdout);
  const tailscale = new Map<string, unknown>(Object.entries(parsed ?? {}));
  const domains = tailscale.get('CertDomains');
  const domain: unknown = Array.isArray(domains) ? domains[0] : null;
  return tailscale.get('BackendState') === 'Running' && typeof domain === 'string' ? domain : null;
}

/** Vite and Nitro each refuse any visitor that doesn't come from this machine. */
function allowVisitorsTo(host: string): InlineConfig {
  return {
    server: { allowedHosts: [host] },
    nitro: {
      devServer: {
        accessControl: {
          // Nothing means that Nitro decides.
          authorize: ({ headers }) => headers.get('host') === `${host}:${PORT}` || undefined,
        },
      },
    },
  };
}

/** Shares the port with the tailnet only, for as long as this process runs. */
function share(logger: Logger): void {
  const serve = spawn('tailscale', ['serve', `--https=${PORT}`, `http://localhost:${PORT}`], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  serve.on('exit', () => {
    logger.error('Tailscale stopped sharing the app.');
  });
  process.on('exit', () => {
    serve.kill();
  });
}

const host = tailscaleHost();
const shared = host === null ? {} : allowVisitorsTo(host);
const server = await createServer({
  ...shared,
  server: { ...shared.server, port: PORT, strictPort: true },
});
await server.listen();
server.printUrls();
const { logger } = server.config;
if (host === null) {
  logger.info('  Not shared: Tailscale is not running, or has no HTTPS certificates.');
} else {
  share(logger);
  logger.info(`  Tailscale: https://${host}:${PORT}/`);
}
server.bindCLIShortcuts({ print: true });
