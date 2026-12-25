// Moves people, passwords, Groups, categories and Savings Goals from the old
// app's database into an empty new one. Tomas runs it with `bun run import`,
// after the new database is migrated.
import { importData } from './import/import-data.ts';
import { report } from './import/report.ts';
import { runOnBothDatabases } from './import/run.ts';

await runOnBothDatabases({
  heading: (oldHost, newHost) => `Reads ${oldHost}, writes ${newHost}.`,
  stopped: 'Stopped.',
  run: async ({ from, to, answers, answersPath }) => {
    const result = await importData({ from, to, answers });
    return {
      text: report(result, answers, answersPath),
      succeeded: result.outcome === 'imported',
    };
  },
});
