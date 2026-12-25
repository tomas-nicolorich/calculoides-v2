// A labelled field that is picked rather than typed, such as a day or a month.
// The picker opens beside the field, and as a bottom sheet on phones.
import { useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Popover } from '@base-ui/react/popover';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from './cn.ts';
import { IconButton } from './icon-button.tsx';

interface PickerFieldProps {
  id: string;
  label: string;
  /** The value as written, or nothing. */
  shown: string;
  placeholder: string;
  disabled?: boolean | undefined;
  /** A message under the field. */
  children?: ReactNode;
  /**
   * What to pick from. It calls `close` once something is picked. Focus goes to
   * the element with `data-autofocus="true"`, if there is one.
   */
  renderPicker: (close: () => void) => ReactNode;
}

export function PickerField({
  id,
  label,
  shown,
  placeholder,
  disabled,
  children,
  renderPicker,
}: PickerFieldProps): ReactElement {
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
        {/* Named by the label and what is in it, so that the value is read out too. */}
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
              shown === ''
                ? 'text-slate-400 dark:text-slate-500'
                : 'text-slate-900 dark:text-slate-100',
            )}
          >
            {shown === '' ? placeholder : shown}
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
              {renderPicker(() => {
                setOpen(false);
              })}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      {children}
    </div>
  );
}

/** The arrows and the heading above what a picker shows. */
export function PickerHeader({
  title,
  previous,
  next,
}: {
  title: string;
  previous: PickerArrow;
  next: PickerArrow;
}): ReactElement {
  return (
    <div className="flex items-center justify-between px-1 pb-2">
      <IconButton
        size="sm"
        aria-label={previous.label}
        disabled={previous.disabled}
        onClick={previous.onClick}
      >
        <ChevronLeft size={16} aria-hidden="true" />
      </IconButton>
      <span
        aria-live="polite"
        className="font-mono text-sm font-semibold text-slate-700 tnum dark:text-slate-200"
      >
        {title}
      </span>
      <IconButton size="sm" aria-label={next.label} disabled={next.disabled} onClick={next.onClick}>
        <ChevronRight size={16} aria-hidden="true" />
      </IconButton>
    </div>
  );
}

interface PickerArrow {
  label: string;
  disabled: boolean;
  onClick: () => void;
}

/** The colours of one day or month to pick. */
export function choiceClass({
  disabled,
  selected,
}: {
  disabled: boolean;
  selected: boolean;
}): string {
  return cn(
    'relative rounded-lg font-mono text-sm tnum transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-balance',
    disabled && 'cursor-not-allowed text-slate-300 dark:text-slate-700',
    !disabled &&
      !selected &&
      'cursor-pointer text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800',
    selected && 'bg-brand-balance font-semibold text-white',
  );
}

/** The mark under today, or under the current month. */
export function NowDot(): ReactElement {
  return <span className="absolute bottom-1 h-1 w-1 rounded-full bg-brand-balance" />;
}
