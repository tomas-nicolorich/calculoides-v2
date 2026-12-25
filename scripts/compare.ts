// Says whether the new database holds what the import should have made of the old
// one, and so whether the switch may go on. Tomas runs it with `bun run compare`,
// after `bun run import`, in the same month and before anyone logs in. It only
// reads from both.
import { compareData } from './compare/compare-data.ts';
import { report } from './compare/report.ts';
import { runOnBothDatabases } from './import/run.ts';

await runOnBothDatabases({
  heading: (oldHost, newHost) => `Compares ${oldHost} with ${newHost}.`,
  stopped: 'STOP.',
  run: async (given) => {
    const comparison = await compareData(given);
    return { text: report(comparison), succeeded: comparison.differences.length === 0 };
  },
});
