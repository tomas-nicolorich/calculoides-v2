// What the comparison prints for Tomas. The last line passes or stops.
import { list } from '../import/sections.ts';
import type { Comparison } from './compare-data.ts';

export function report({ differences, periods, leftBehind }: Comparison): string {
  const verdict =
    differences.length === 0
      ? 'PASS. The new database holds what the old one does.'
      : `STOP. Differences: ${differences.length}. Don't switch.`;
  return [
    ...list('Left behind by the import', leftBehind),
    ...list('Periods compared', periods),
    ...list('Differences', differences),
    '',
    verdict,
  ].join('\n');
}
