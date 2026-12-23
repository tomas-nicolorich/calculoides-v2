import type { ReactElement } from 'react';

/** Each bar's angle, top and height. */
const bars = [
  [120, 16, 10],
  [145, 12, 14],
  [170, 14, 12],
  [195, 10, 16],
  [220, 13, 13],
  [245, 8, 18],
  [295, 9, 17],
  [320, 13, 13],
  [345, 11, 15],
  [10, 15, 11],
  [35, 12, 14],
  [60, 14, 12],
] as const;

// A ledger-bar C: 13 tally bars on a 300 degree arc with the gap to the right,
// and one wider bar at the bottom in the income colour.
export function Logo({ className }: { className?: string }): ReactElement {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" data-testid="brand-mark">
      {bars.map(([angle, y, height]) => (
        <g key={angle} transform={`rotate(${angle} 50 50)`}>
          <rect x="46.5" y={y} width="7" height={height} rx="3" className="fill-brand-balance" />
        </g>
      ))}
      <g transform="rotate(270 50 50)">
        <rect x="45.5" y="4" width="9" height="22" rx="4" className="fill-brand-income" />
      </g>
    </svg>
  );
}
