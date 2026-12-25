// A bar that fills up, without a chart library. It is made of phrasing content,
// so that it can sit inside a button.
import type { ReactElement } from 'react';
import type { SpendState } from '../../calculations/category.ts';

const fills: Record<SpendState, string> = {
  under: 'bg-brand-income',
  near: 'bg-brand-transfer',
  over: 'bg-brand-expense',
};

export function ProgressMeter({
  value,
  max,
  state,
  label,
  text,
  textSide = 'right',
}: {
  /** How much of `max`. `max` can be 0 or below: then any value is all of it. */
  value: number;
  max: number;
  /** Gives the colour. */
  state: SpendState;
  /** What the bar measures, for a screen reader. */
  label: string;
  /** Shown above the bar, and read out as its value. */
  text?: string;
  textSide?: 'left' | 'right';
}): ReactElement {
  const whole = Math.max(max, 1);
  const filled = Math.min(value, whole);
  return (
    <span className="flex flex-col gap-2">
      {text !== undefined && (
        <span
          className={`font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 ${textSide === 'left' ? 'text-left' : 'text-right'}`}
        >
          {text}
        </span>
      )}
      {/* The native element is hidden, because it can't be styled alike everywhere. */}
      <progress
        className="sr-only"
        aria-label={label}
        aria-valuetext={text}
        max={whole}
        value={filled}
      />
      <span
        aria-hidden="true"
        data-state={state}
        className="block h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
      >
        <span
          className={`block h-full w-full origin-left rounded-full transition-transform duration-500 ease-out ${fills[state]}`}
          style={{ transform: `scaleX(${filled / whole})` }}
        />
      </span>
    </span>
  );
}
