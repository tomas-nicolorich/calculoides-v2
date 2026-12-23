import { localDatabaseUrl } from './postgres.ts';
import { seed } from './seed-data.ts';

// Always the local container, whatever the environment says.
await seed(localDatabaseUrl);
