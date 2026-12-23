type Environment = Readonly<Record<string, string | undefined>>;

function required(environment: Environment, name: string): string {
  const value = environment[name];
  if (value === undefined || value === '') {
    throw new Error(`${name} is not set. The app cannot start without it.`);
  }
  return value;
}

/** What the running app needs. */
export function readSettings(environment: Environment = process.env): { databaseUrl: string } {
  return { databaseUrl: required(environment, 'DATABASE_URL') };
}

/** Migrations bypass the pooler, so only they need this address. */
export function readDirectDatabaseUrl(environment: Environment = process.env): string {
  return required(environment, 'DATABASE_URL_UNPOOLED');
}
