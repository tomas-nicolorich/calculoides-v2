// The icons of `category-icon.tsx` to choose from, with a search.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Popover } from '@base-ui/react/popover';
import { ChevronDown, Search } from 'lucide-react';
import { CategoryIcon, iconGroups, iconLabel, knownIcon } from './category-icon.tsx';
import { cn } from './cn.ts';

/** The groups with only the icons whose name holds what was typed. */
function matching(typed: string): { label: string; keys: string[] }[] {
  const wanted = typed.trim().toLowerCase();
  return iconGroups
    .map((group) => ({
      label: group.label,
      keys: Object.keys(group.icons).filter((key) => key.replaceAll('-', ' ').includes(wanted)),
    }))
    .filter((group) => group.keys.length > 0);
}

function Choices({
  chosen,
  onChoose,
}: {
  chosen: string;
  onChoose: (key: string) => void;
}): ReactElement {
  const [typed, setTyped] = useState('');
  const groups = matching(typed);
  return (
    <>
      <div className="relative">
        <Search
          size={15}
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          autoFocus
          type="text"
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
          }}
          // Enter here would send the form around the picker.
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
            }
          }}
          placeholder="Search icons..."
          aria-label="Search icons"
          className="h-9 w-full rounded-xl pl-9 pr-3 text-sm"
        />
      </div>
      <div className="mt-3 max-h-72 space-y-3 overflow-y-auto p-1">
        {groups.length === 0 && (
          <p className="py-6 text-center text-sm text-slate-400">No icons found</p>
        )}
        {groups.map((group) => (
          <div key={group.label} className="space-y-1.5">
            <p className="px-0.5 text-[11px] font-medium uppercase tracking-widest text-slate-400 dark:text-slate-500">
              {group.label}
            </p>
            <div className="grid grid-cols-6 gap-1">
              {group.keys.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-label={iconLabel(key)}
                  aria-pressed={chosen === key}
                  title={iconLabel(key)}
                  onClick={() => {
                    onChoose(key);
                  }}
                  className={cn(
                    'grid place-items-center rounded-xl p-0.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-balance',
                    chosen === key
                      ? 'ring-2 ring-brand-category ring-offset-1 ring-offset-card'
                      : 'opacity-70 hover:opacity-100',
                  )}
                >
                  <CategoryIcon icon={key} size="sm" />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export function IconPicker({
  icon,
  onChange,
  disabled,
}: {
  /** A stored key. */
  icon: string;
  onChange: (key: string) => void;
  disabled?: boolean;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const chosen = knownIcon(icon);

  return (
    <div className="space-y-2">
      <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">Icon</span>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          disabled={disabled}
          aria-label={`Icon: ${iconLabel(chosen)}`}
          className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 text-left shadow-xs transition-colors hover:border-slate-300 focus-visible:border-brand-balance focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-balance disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
        >
          <CategoryIcon icon={chosen} size="sm" />
          <span className="flex-1 truncate text-sm font-medium text-slate-700 dark:text-slate-200">
            {iconLabel(chosen)}
          </span>
          <ChevronDown size={16} aria-hidden="true" className="flex-none text-slate-400" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            // "fixed", so that opening it on a phone can't widen the page.
            positionMethod="fixed"
            className="z-50 max-w-(--available-width)"
            sideOffset={4}
            collisionPadding={16}
          >
            <Popover.Popup
              aria-label="Choose icon"
              className="w-80 max-w-full rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl transition-[scale,opacity] duration-150 ease-out data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 dark:border-slate-800 dark:bg-slate-900"
            >
              <Choices
                chosen={chosen}
                onChoose={(key) => {
                  onChange(key);
                  setOpen(false);
                }}
              />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
