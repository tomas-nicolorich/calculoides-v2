import { useState } from 'react';
import type { ReactElement } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { QueryKey } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { cn } from './cn.ts';
import { IconButton } from './icon-button.tsx';

/** Reloads the data under `queryKey`. It spins only after a press. */
export function ReloadButton({ queryKey }: { queryKey: QueryKey }): ReactElement {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  async function reload(): Promise<void> {
    setPending(true);
    try {
      // A failed reload resolves too; the screen shows it.
      await queryClient.invalidateQueries({ queryKey });
    } finally {
      setPending(false);
    }
  }

  return (
    <IconButton aria-label="Reload data" disabled={pending} onClick={() => void reload()}>
      <RefreshCw size={16} className={cn(pending && 'animate-spin')} />
    </IconButton>
  );
}
