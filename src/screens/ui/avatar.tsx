import { Children } from 'react';
import type { ReactElement, ReactNode } from 'react';

const SIZE = 'h-[34px] w-[34px] text-xs';
const SMALL = 'h-[24px] w-[24px] text-[11px]';

// The colours in styles.css, each written out: Tailwind leaves out of the built
// stylesheet any whose name it can't find in the source.
const COLOURS = [
  'var(--color-member-1)',
  'var(--color-member-2)',
  'var(--color-member-3)',
  'var(--color-member-4)',
  'var(--color-member-5)',
  'var(--color-member-6)',
  'var(--color-member-7)',
  'var(--color-member-8)',
  'var(--color-member-9)',
  'var(--color-member-10)',
];

/** Two letters of a single name, or the first letters of the first two words. */
function initials(name: string): string {
  const [first = '', second] = name.trim().split(/\s+/u);
  const letters = second === undefined ? first.slice(0, 2) : `${first[0] ?? ''}${second[0] ?? ''}`;
  return letters.toUpperCase();
}

/** The colour of the Member at this position in a Group. */
export function memberColour(position: number): string | undefined {
  return COLOURS[position % COLOURS.length];
}

/** A Member's circle. `colorIndex` is their position in the Group, which gives the colour. */
export function Avatar({
  name,
  colorIndex,
  size = 'sm',
}: {
  name: string;
  colorIndex: number;
  /** `xs` is for a line of text. */
  size?: 'xs' | 'sm';
}): ReactElement {
  return (
    <span
      title={name}
      className={`inline-grid flex-none place-items-center rounded-full font-semibold leading-none select-none text-white ${size === 'xs' ? SMALL : SIZE}`}
      style={{ background: memberColour(colorIndex) }}
    >
      {initials(name)}
    </span>
  );
}

/** Overlapping avatars. Past `max`, a `+N` circle counts the rest. */
export function AvatarGroup({ max, children }: { max: number; children: ReactNode }): ReactElement {
  const all = Children.toArray(children);
  const rest = all.length - max;
  return (
    <span className="flex [&>*:not(:first-child)]:-ml-2 [&>*]:ring-2 [&>*]:ring-card">
      {all.slice(0, max)}
      {rest > 0 && (
        <span
          className={`inline-grid place-items-center rounded-full font-semibold leading-none bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200 ${SIZE}`}
        >
          +{rest}
        </span>
      )}
    </span>
  );
}
