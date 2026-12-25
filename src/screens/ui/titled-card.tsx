// A card that is a region of its page, named by its title.
import { useId } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Card } from './card.tsx';

export function TitledCard({
  title,
  action,
  children,
}: {
  title: string;
  /** Beside the title. */
  action?: ReactNode;
  children: ReactNode;
}): ReactElement {
  const heading = useId();
  return (
    <section aria-labelledby={heading}>
      <Card>
        <div className="mb-4 flex min-h-7 items-center justify-between gap-3">
          <h2
            id={heading}
            className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white"
          >
            {title}
          </h2>
          {action}
        </div>
        {children}
      </Card>
    </section>
  );
}
