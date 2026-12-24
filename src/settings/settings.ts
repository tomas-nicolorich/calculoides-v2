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

/** Production sends through Resend. Locally, emails go to a folder. */
type EmailSettings = { resendApiKey: string } | { outbox: string };

/**
 * Exactly one way has to be set, so that a missing Resend key in production
 * stops the app instead of quietly writing emails to files.
 */
function readEmailSettings(environment: Environment): EmailSettings {
  const resendApiKey = optional(environment, 'RESEND_API_KEY');
  const outbox = optional(environment, 'EMAIL_OUTBOX');
  if (resendApiKey !== null && outbox === null) {
    return { resendApiKey };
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

/** Migrations bypass the pooler, so only they need this address. */
export function readDirectDatabaseUrl(environment: Environment = process.env): string {
  return required(environment, 'DATABASE_URL_UNPOOLED');
}
