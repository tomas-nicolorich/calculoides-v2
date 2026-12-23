import { ensurePostgres } from '../scripts/postgres.ts';

/** Playwright runs this once, before any worker starts. */
// oxlint-disable-next-line import/no-default-export -- Playwright calls the default export
export default async function startPostgres(): Promise<void> {
  await ensurePostgres();
}
