type Environment = Readonly<Record<string, string | undefined>>;

function optional(environment: Environment, name: string): string | null {
  const value = environment[name];
  return value === undefined || value === '' ? null : value;
}

function required(environment: Environment, name: string): string {
  const value = optional(environment, name);
  if (value === null) {
    throw new Error(`${name} is not set. The app cannot start without it.`);
  }
  return value;
}

/** Who Resend may email: everyone, or the one address of the rehearsal. */
type Recipients = 'everyone' | { only: string };

/** Production and the rehearsal send through Resend. Locally, emails go to a folder. */
type EmailSettings = { resendApiKey: string; recipients: Recipients } | { outbox: string };

// One plain address: no list, no name around it, and no wildcard.
const oneAddress = /^[^\s,;<>"*@]+@[^\s,;<>"*@]+$/u;

/**
 * The app doesn't start with a Resend key unless EMAIL_RECIPIENTS says who it may
 * email. So if Tomas forgets the setting in the rehearsal, which holds real
 * addresses, the app stops instead of emailing them. `bun run deploy` sets
 * `everyone` on the deployment it makes.
 */
function readRecipients(environment: Environment): Recipients {
  const value = required(environment, 'EMAIL_RECIPIENTS');
  if (value === 'everyone') {
    return value;
  }
  if (!oneAddress.test(value)) {
    // The value is not repeated, because it can hold someone's address.
    throw new Error('EMAIL_RECIPIENTS must be "everyone" or one email address.');
  }
  return { only: value.toLowerCase() };
}

/**
 * Exactly one way has to be set, so that a missing Resend key in production
 * stops the app instead of quietly writing emails to files.
 */
function readEmailSettings(environment: Environment): EmailSettings {
  const resendApiKey = optional(environment, 'RESEND_API_KEY');
  const outbox = optional(environment, 'EMAIL_OUTBOX');
  if (resendApiKey !== null && outbox === null) {
    return { resendApiKey, recipients: readRecipients(environment) };
  }
  if (outbox !== null && resendApiKey === null) {
    return { outbox };
  }
  throw new Error('Set exactly one of RESEND_API_KEY (send) and EMAIL_OUTBOX (save to a folder).');
}

interface Settings {
  databaseUrl: string;
  authUrl: string;
  authSecret: string;
  email: EmailSettings;
  /** The commit that `bun run deploy` deployed. */
  version: string;
}

/** What the running app needs. */
export function readSettings(environment: Environment = process.env): Settings {
  return {
    databaseUrl: required(environment, 'DATABASE_URL'),
    authUrl: required(environment, 'BETTER_AUTH_URL'),
    authSecret: required(environment, 'BETTER_AUTH_SECRET'),
    email: readEmailSettings(environment),
    version: optional(environment, 'APP_VERSION') ?? 'local',
  };
}

const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

// Anything else in an address could send the connection elsewhere, or turn a
// certificate check off. `channel_binding` is in the addresses Neon hands out.
const allowedParameters = new Set([
  'sslmode',
  'sslrootcert',
  'channel_binding',
  'application_name',
]);

/** The address, and which database it names. No message holds the address. */
function readMoveAddress(environment: Environment, name: string) {
  const address = required(environment, name);
  const url = URL.canParse(address) ? new URL(address) : null;
  if (url === null || !/^postgres(?:ql)?:$/u.test(url.protocol) || url.hostname === '') {
    throw new Error(
      `${name} is not a Postgres address with a host. Percent-encode a password's special characters.`,
    );
  }
  const parameters = [...url.searchParams.keys()];
  const once = new Set(parameters).size === parameters.length;
  if (!once || !parameters.every((parameter) => allowedParameters.has(parameter))) {
    throw new Error(`${name} may have only ${[...allowedParameters].join(', ')}, each once.`);
  }
  const sslmode = url.searchParams.get('sslmode');
  if (sslmode === 'no-verify') {
    throw new Error(`${name} turns certificate checks off.`);
  }
  const host = url.hostname.toLowerCase();
  const local = localHosts.has(host);
  if (!local && sslmode !== 'verify-full') {
    throw new Error(`${name} is remote, so it needs sslmode=verify-full.`);
  }
  const database = `${local ? 'localhost' : host}:${url.port || '5432'}${url.pathname}`;
  return { address, database };
}

/** What the import and the comparison read and write. They need no other setting. */
export function readMoveAddresses(environment: Environment = process.env): {
  oldDatabaseUrl: string;
  newDatabaseUrl: string;
} {
  if (environment.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
    throw new Error('NODE_TLS_REJECT_UNAUTHORIZED turns certificate checks off. Unset it.');
  }
  const old = readMoveAddress(environment, 'OLD_DATABASE_URL');
  const next = readMoveAddress(environment, 'NEW_DATABASE_URL');
  if (old.database === next.database) {
    throw new Error('OLD_DATABASE_URL and NEW_DATABASE_URL name the same database.');
  }
  return { oldDatabaseUrl: old.address, newDatabaseUrl: next.address };
}

/** Migrations bypass the pooler, so only they need this address. */
export function readDirectDatabaseUrl(environment: Environment = process.env): string {
  return required(environment, 'DATABASE_URL_UNPOOLED');
}
