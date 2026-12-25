import type { ReactElement } from 'react';
import { Select as BaseSelect } from '@base-ui/react/select';
import { Check, ChevronDown } from 'lucide-react';

interface SelectProps {
  /** For a `<label htmlFor>`. */
  id?: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
  /** What shows while none of the options is chosen. */
  placeholder?: string;
}

/** A dropdown of options. */
export function Select({
  id,
  value,
  options,
  onChange,
  disabled,
  placeholder = 'Select...',
}: SelectProps): ReactElement {
  return (
    <BaseSelect.Root
      value={value}
      onValueChange={(next: string | null) => {
        onChange(next ?? '');
      }}
      disabled={disabled}
    >
      <BaseSelect.Trigger
        id={id}
        className="flex h-9 w-full items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm text-left shadow-xs transition-colors hover:border-slate-300 dark:hover:border-slate-700 focus:outline-none focus:border-brand-balance focus:ring-1 focus:ring-brand-balance data-disabled:cursor-not-allowed data-disabled:opacity-60 cursor-pointer"
      >
        <BaseSelect.Value className="truncate">
          {(chosen: string | null) =>
            options.find((option) => option.value === chosen)?.label ?? placeholder
          }
        </BaseSelect.Value>
        <BaseSelect.Icon className="flex h-4 w-4 flex-none items-center justify-center opacity-50">
          <ChevronDown size={16} />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          // "fixed", so that opening it on a phone can't widen the page and
          // push a fixed dialog off screen.
          positionMethod="fixed"
          className="z-50 w-(--anchor-width) max-w-(--available-width)"
          sideOffset={4}
          collisionPadding={16}
          alignItemWithTrigger={false}
        >
          <BaseSelect.Popup className="max-h-60 w-full overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 shadow-2xl transition-[transform,opacity] duration-150 ease-out data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0">
            <BaseSelect.List className="space-y-0.5">
              {options.map((option) => (
                <BaseSelect.Item
                  key={option.value}
                  value={option.value}
                  className="flex cursor-pointer select-none items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none hover:bg-slate-100 dark:hover:bg-slate-800 data-highlighted:bg-slate-100 dark:data-highlighted:bg-slate-800"
                >
                  <BaseSelect.ItemText className="[overflow-wrap:anywhere]">
                    {option.label}
                  </BaseSelect.ItemText>
                  <BaseSelect.ItemIndicator className="flex items-center justify-center">
                    <Check size={16} className="text-brand-balance" />
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
