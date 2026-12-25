// A labelled field that picks a day from a calendar: there is no typing.
import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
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
import { choiceClass, NowDot, PickerField, PickerHeader } from './picker-field.tsx';

const weekdays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

interface Limits {
  /** The first and the last day that can be picked. */
  min: string | undefined;
  max: string;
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
      <PickerHeader
        title={monthAndYear(month)}
        previous={{
          label: 'Previous month',
          disabled: min !== undefined && month <= monthOf(min),
          onClick: () => {
            setMonth(monthAfter(month, -1));
          },
        }}
        next={{
          label: 'Next month',
          disabled: month >= monthOf(max),
          onClick: () => {
            setMonth(monthAfter(month, 1));
          },
        }}
      />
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
              className={cn(
                'grid h-9 w-9 place-items-center justify-self-center',
                choiceClass({ disabled, selected }),
              )}
            >
              {dayNumber(day)}
              {day === now && !selected && <NowDot />}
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
  return (
    <PickerField
      id={id}
      label={label}
      shown={value === '' ? '' : shortDate(value)}
      placeholder={placeholder}
      disabled={disabled}
      renderPicker={(close) => (
        <Days
          value={value}
          min={min}
          max={max}
          onPick={(day) => {
            onChange(day);
            close();
          }}
        />
      )}
    >
      {children}
    </PickerField>
  );
}
