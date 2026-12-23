// Run by `bun run db:seed`, with Bun: the app's code has JSX, which Node can't run.
import { database } from '../src/database/database.ts';
import { seed } from './seed-data.ts';

await seed();
await database.$client.end();
