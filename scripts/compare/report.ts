// What the comparison prints for Tomas. The last line passes or stops.
import type { Comparison } from './compare-data.ts';

function section(heading: string, lines: string[]): string[] {
  return lines.length === 0 ? [] : ['', `${heading}:`, ...lines.map((line) => `- ${line}`)];
}

export function report({ differences, changed, periods, leftBehind }: Comparison): string {
  const verdict =
    differences.length === 0
      ? 'PASS. The new database holds what the old one does.'
      : `STOP. Differences: ${differences.length}. Don't switch.`;
  return [
    ...section('Left behind by the import', leftBehind),
    ...section('Periods compared', periods),
    ...section('Changed since the import, which does not stop the switch', changed),
    ...section('Differences', differences),
    '',
    verdict,
  ].join('\n');
}
