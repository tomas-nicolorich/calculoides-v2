// What a row of a list of records is made of.
import type { ReactElement, ReactNode } from 'react';
import { firstName } from '../member-names.ts';
import { Avatar } from '../ui/avatar.tsx';
import { cn } from '../ui/cn.ts';

/** A Member by their first name, and whether they have left the Group. */
export function RecordMemberName({
  member,
  isFull = false,
}: {
  member: { name: string; colorIndex: number; isFormer: boolean };
  /** The whole name, beside a bigger circle. */
  isFull?: boolean;
}): ReactElement {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <Avatar size={isFull ? 'sm' : 'xs'} name={member.name} colorIndex={member.colorIndex} />
      <span className="truncate">{isFull ? member.name : firstName(member.name)}</span>
      {member.isFormer && (
        <span className="flex-none text-xs text-slate-400 dark:text-slate-500">(Former)</span>
      )}
    </span>
  );
}

/**
 * A row of the phone list. With `onOpen` it is a button, so a tap, Enter and
 * Space open it. Without, it only shows.
 */
export function PhoneRow({
  onOpen,
  className,
  children,
}: {
  onOpen?: () => void;
  /** The colour of the focus ring, for a list that isn't blue. */
  className?: string;
  /** Text and inline elements only, because a button can't hold others. */
  children: ReactNode;
}): ReactElement {
  const row = 'block w-full px-6 py-3.5 text-left';
  return (
    <li className="border-b border-slate-100 last:border-b-0 dark:border-slate-800">
      {onOpen === undefined ? (
        <div className={row}>{children}</div>
      ) : (
        <button
          type="button"
          onClick={onOpen}
          className={cn(
            row,
            'cursor-pointer transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-balance dark:hover:bg-slate-800/40',
            className,
          )}
        >
          {children}
        </button>
      )}
    </li>
  );
}
