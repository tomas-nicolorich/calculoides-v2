import { defineConfig } from 'drizzle-kit';
import { readDirectDatabaseUrl } from './src/settings/settings.ts';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema.ts',
  out: './drizzle',
  dbCredentials: { url: readDirectDatabaseUrl() },
});
