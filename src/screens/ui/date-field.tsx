// A labelled field that picks a day from a calendar: there is no typing. The
// calendar opens beside the field, and as a bottom sheet on phones.
import { useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Popover } from '@base-ui/react/popover';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  dayNumber,
  daysIn,
  longDate,
  monthAfter,
  monthAndYear,
  monthOf,
  shortDate,
  weekdayOf,
} from '../../calendar/months.ts';
import { today } from '../../calendar/today.ts';
import { cn } from './cn.ts';
import { IconButton } from './icon-button.tsx';

const weekdays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

interface Limits {
  /** The first and the last day that can be picked. */
  min: string | undefined;
  max: string;
}

function dayClass({ disabled, selected }: { disabled: boolean; selected: boolean }): string {
  return cn(
    'relative grid h-9 w-9 place-items-center justify-self-center rounded-lg font-mono text-sm tnum transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-balance',
    disabled && 'cursor-not-allowed text-slate-300 dark:text-slate-700',
    !disabled &&
      !selected &&
      'cursor-pointer text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800',
    selected && 'bg-brand-balance font-semibold text-white',
  );
}

/** One month's days, with the arrows to the months beside it. */
function Days({
  value,
  min,
  max,
  onPick,
}: Limits & { value: string; onPick: (day: string) => void }): ReactElement {
  const [month, setMonth] = useState(() => monthOf(value === '' ? max : value));
  const now = today();
  const first = month.slice(0, -2);
  const days = Array.from(
    { length: daysIn(month) },
    (_, index) => `${first}${String(index + 1).padStart(2, '0')}`,
  );

  return (
    <div>
      <div className="flex items-center justify-between px-1 pb-2">
        <IconButton
          size="sm"
          aria-label="Previous month"
          disabled={min !== undefined && month <= monthOf(min)}
          onClick={() => {
            setMonth(monthAfter(month, -1));
          }}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </IconButton>
        <span
          aria-live="polite"
          className="font-mono text-sm font-semibold text-slate-700 tnum dark:text-slate-200"
        >
          {monthAndYear(month)}
        </span>
        <IconButton
          size="sm"
          aria-label="Next month"
          disabled={month >= monthOf(max)}
          onClick={() => {
            setMonth(monthAfter(month, 1));
          }}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </IconButton>
      </div>
      <div
        aria-hidden="true"
        className="grid grid-cols-7 gap-1 pb-1 text-center text-[11px] font-medium text-slate-400 dark:text-slate-500"
      >
        {weekdays.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {/* The days of the week before the month starts. */}
        {weekdays.slice(0, weekdayOf(month)).map((weekday) => (
          <span key={weekday} />
        ))}
        {days.map((day) => {
          const disabled = (min !== undefined && day < min) || day > max;
          const selected = day === value;
          return (
            <button
              key={day}
              type="button"
              aria-label={longDate(day)}
              aria-pressed={selected}
              data-autofocus={day === (value === '' ? now : value) ? 'true' : undefined}
              disabled={disabled}
              onClick={() => {
                onPick(day);
              }}
              className={dayClass({ disabled, selected })}
            >
              {dayNumber(day)}
              {day === now && !selected && (
                <span className="absolute bottom-1 h-1 w-1 rounded-full bg-brand-balance" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DateField({
  id,
  label,
  value,
  min,
  max,
  placeholder = 'Select date',
  disabled,
  onChange,
  children,
}: Limits & {
  id: string;
  label: string;
  /** A day like `2026-03-15`, or nothing. */
  value: string;
  placeholder?: string;
  disabled?: boolean;
  onChange: (day: string) => void;
  /** A message under the field. */
  children?: ReactNode;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const popup = useRef<HTMLDivElement>(null);
  const labelId = `${id}-label`;
  const valueId = `${id}-value`;

  return (
    <div className="space-y-2">
      <label
        id={labelId}
        htmlFor={id}
        className="block text-sm font-medium text-slate-700 dark:text-slate-300"
      >
        {label}
      </label>
      <Popover.Root open={open} onOpenChange={setOpen}>
        {/* Named by the label and the day in it, so that the day is read out too. */}
        <Popover.Trigger
          id={id}
          aria-labelledby={`${labelId} ${valueId}`}
          disabled={disabled}
          className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-sm shadow-xs transition-colors hover:border-slate-300 focus-visible:border-brand-balance focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-balance disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <Calendar size={16} aria-hidden="true" className="shrink-0 text-slate-400" />
          <span
            id={valueId}
            className={cn(
              'flex-1 truncate font-mono tnum',
              value === ''
                ? 'text-slate-400 dark:text-slate-500'
                : 'text-slate-900 dark:text-slate-100',
            )}
          >
            {value === '' ? placeholder : shortDate(value)}
          </span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Backdrop className="fixed inset-0 z-50 bg-slate-900/50 md:hidden dark:bg-slate-900/80" />
          <Popover.Positioner
            // "fixed", so that opening it can't widen the page. On phones it
            // ignores the field and sits at the bottom.
            positionMethod="fixed"
            className="z-50 max-w-(--available-width) max-md:fixed! max-md:inset-x-0! max-md:top-auto! max-md:bottom-0! max-md:max-w-full! max-md:transform-none!"
            sideOffset={4}
            collisionPadding={16}
          >
            <Popover.Popup
              ref={popup}
              initialFocus={() =>
                popup.current?.querySelector<HTMLElement>('[data-autofocus="true"]:enabled') ?? true
              }
              className="w-80 max-w-full rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl outline-none max-md:w-full max-md:rounded-b-none max-md:pb-[calc(1.5rem+env(safe-area-inset-bottom))] dark:border-slate-800 dark:bg-slate-900"
            >
              <Popover.Title className="sr-only">{label}</Popover.Title>
              <Days
                value={value}
                min={min}
                max={max}
                onPick={(day) => {
                  onChange(day);
                  setOpen(false);
                }}
              />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      {children}
    </div>
  );
}
