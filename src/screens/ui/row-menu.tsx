// The menu at the end of a table row.
import type { ReactElement } from 'react';
import { Menu } from '@base-ui/react/menu';
import { MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { cn } from './cn.ts';
import { IconButton } from './icon-button.tsx';

const itemClass =
  'flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm outline-none data-highlighted:bg-slate-100 dark:data-highlighted:bg-slate-800';

/** An action left out is not offered. */
export function RowMenu({
  label,
  onEdit,
  onDelete,
  isEditShut = false,
}: {
  /** Names the button, like "Options for Groceries". */
  label: string;
  onEdit?: () => void;
  /** Edit is shown, and can't be picked for now. */
  isEditShut?: boolean;
  onDelete?: () => void;
}): ReactElement {
  return (
    <Menu.Root>
      <Menu.Trigger render={<IconButton size="sm" aria-label={label} />}>
        <MoreVertical size={16} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="z-40 outline-none" sideOffset={4} align="end">
          <Menu.Popup className="w-32 rounded-xl border border-slate-200 bg-white p-1 shadow-lg outline-none dark:border-slate-800 dark:bg-slate-900">
            {onEdit !== undefined && (
              <Menu.Item
                className={cn(
                  itemClass,
                  'text-slate-700 dark:text-slate-200 data-disabled:cursor-default data-disabled:opacity-50',
                )}
                disabled={isEditShut}
                onClick={onEdit}
              >
                <Pencil size={14} aria-hidden="true" />
                Edit
              </Menu.Item>
            )}
            {onDelete !== undefined && (
              <Menu.Item className={cn(itemClass, 'text-brand-expense')} onClick={onDelete}>
                <Trash2 size={14} aria-hidden="true" />
                Delete
              </Menu.Item>
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
