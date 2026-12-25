// A labelled field that picks a month, without a day: there is no typing.
import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { monthAfter, monthAndYear, monthName, yearOf } from '../../calendar/months.ts';
import { currentMonth } from '../../calendar/today.ts';
import { cn } from './cn.ts';
import { choiceClass, NowDot, PickerField, PickerHeader } from './picker-field.tsx';

/** One year's months, with the arrows to the years beside it. */
function Months({
  value,
  min,
  onPick,
}: {
  value: string;
  min: string;
  onPick: (month: string) => void;
}): ReactElement {
  // A value before `min` is shown in the field, and its year has nothing to pick.
  const start = value > min ? value : min;
  const [january, setJanuary] = useState(() => `${yearOf(start)}-01-01`);
  const months = Array.from({ length: 12 }, (_, index) => monthAfter(january, index));
  const now = currentMonth();

  return (
    <div>
      <PickerHeader
        title={yearOf(january)}
        previous={{
          label: 'Previous year',
          disabled: yearOf(january) <= yearOf(min),
          onClick: () => {
            setJanuary(monthAfter(january, -12));
          },
        }}
        next={{
          label: 'Next year',
          disabled: false,
          onClick: () => {
            setJanuary(monthAfter(january, 12));
          },
        }}
      />
      <div className="grid grid-cols-3 gap-1">
        {months.map((month) => {
          const disabled = month < min;
          const selected = month === value;
          return (
            <button
              key={month}
              type="button"
              aria-label={monthAndYear(month)}
              aria-pressed={selected}
              data-autofocus={month === start ? 'true' : undefined}
              disabled={disabled}
              onClick={() => {
                onPick(month);
              }}
              className={cn('py-2.5', choiceClass({ disabled, selected }))}
            >
              {monthName(month).slice(0, 3)}
              {month === now && !selected && <NowDot />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MonthField({
  id,
  label,
  value,
  min,
  disabled,
  onChange,
  children,
}: {
  id: string;
  label: string;
  /** A month as its first day, like `2026-03-01`, or nothing. */
  value: string;
  /** The first month that can be picked. */
  min: string;
  disabled?: boolean;
  onChange: (month: string) => void;
  /** A message under the field. */
  children?: ReactNode;
}): ReactElement {
  return (
    <PickerField
      id={id}
      label={label}
      shown={value === '' ? '' : monthAndYear(value)}
      placeholder="Select month"
      disabled={disabled}
      renderPicker={(close) => (
        <Months
          value={value}
          min={min}
          onPick={(month) => {
            onChange(month);
            close();
          }}
        />
      )}
    >
      {children}
    </PickerField>
  );
}
