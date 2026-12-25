// A screen's "add" action: a button in the header on desktop, and a round one
// above the tab bar on phones.
import type { ReactElement } from 'react';
import { Plus } from 'lucide-react';
import { Button } from './button.tsx';

export function AddButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}): ReactElement {
  return (
    <>
      <Button
        variant="cta"
        className="hidden md:inline-flex"
        leadingIcon={<Plus size={16} aria-hidden="true" />}
        onClick={onClick}
      >
        {label}
      </Button>
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 grid h-14 w-14 cursor-pointer place-items-center rounded-full bg-brand-balance text-white shadow-[var(--glow-balance)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-balance focus-visible:ring-offset-2 md:hidden"
      >
        <Plus size={24} aria-hidden="true" />
      </button>
    </>
  );
}
