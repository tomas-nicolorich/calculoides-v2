// What a deploy needs to know about production, read from Tomas's vault.
import { spawnSync } from 'node:child_process';

const ENTRY = 'calculoides-production';

export interface Production {
  /** Where people open the app. */
  url: string;
  /** Migrations use the direct address, because the pooler can't run all of them. */
  directDatabaseUrl: string;
}

function readField(name: string): string {
  const { status, stdout, stderr, error } = spawnSync(
    'omawarden',
    ['vault', 'get', ENTRY, '--field', `custom.${name}`],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const value = status === 0 ? stdout.trim() : '';
  if (value === '') {
    throw new Error(
      `Could not read ${name} from the vault entry ${ENTRY}. Is the vault unlocked?\n${error?.message ?? stderr.trim()}`,
    );
  }
  return value;
}

/** The address, if it is one. The message never shows the value: it can hold a password. */
function parse(name: string, value: string): URL {
  const url = URL.parse(value);
  if (url === null) {
    throw new Error(`${name} in the vault is not an address.`);
  }
  return url;
}

function checkDatabase(name: string, value: string): URL {
  const url = parse(name, value);
  if (!url.hostname.endsWith('.eu-central-1.aws.neon.tech')) {
    throw new Error(`${name} in the vault is not a Neon address in Frankfurt.`);
  }
  if (url.searchParams.getAll('sslmode').join(',') !== 'verify-full') {
    throw new Error(`${name} in the vault must have sslmode=verify-full.`);
  }
  return url;
}

export function readProduction(): Production {
  const directDatabaseUrl = readField('DATABASE_URL_UNPOOLED');
  const direct = checkDatabase('DATABASE_URL_UNPOOLED', directDatabaseUrl);
  if (direct.hostname.includes('-pooler.')) {
    throw new Error(
      'DATABASE_URL_UNPOOLED in the vault is the pooled address, not the direct one.',
    );
  }

  // The app's own address, as copied to Vercel. A migration of another database would not help it.
  const pooled = checkDatabase('DATABASE_URL', readField('DATABASE_URL'));
  if (
    !pooled.hostname.includes('-pooler.') ||
    pooled.hostname.replace('-pooler.', '.') !== direct.hostname ||
    pooled.pathname !== direct.pathname
  ) {
    throw new Error(
      'DATABASE_URL in the vault is not the pooled address of the database in DATABASE_URL_UNPOOLED.',
    );
  }

  const url = readField('BETTER_AUTH_URL');
  const { protocol, origin } = parse('BETTER_AUTH_URL', url);
  if (protocol !== 'https:' || origin !== url) {
    throw new Error(
      'BETTER_AUTH_URL in the vault must be https:// and a host, with nothing after it.',
    );
  }
  return { url, directDatabaseUrl };
}
