import type { ReactElement } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Button } from '../ui/button.tsx';
import { Card } from '../ui/card.tsx';

/** The same for a Group that doesn't exist and one that isn't the User's. */
export function NoAccess(): ReactElement {
  const navigate = useNavigate();
  return (
    <Card className="py-12 text-center">
      <p className="text-slate-500 dark:text-slate-400 mb-6">
        This Group doesn&apos;t exist or you no longer have access
      </p>
      <Button variant="cta" onClick={() => void navigate({ to: '/groups' })}>
        Go to Groups
      </Button>
    </Card>
  );
}
