import { useState } from 'react';
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useHydrated } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { LoadError } from '../ui/load-error.tsx';
import { ReloadButton } from '../ui/reload-button.tsx';
import { CreateGroupDialog } from './create-group-dialog.tsx';
import { GroupList, GroupListSkeleton } from './group-list.tsx';
import { groupsKey, myGroupsQuery } from './queries.ts';

export function MyGroups(): ReactElement {
  const hydrated = useHydrated();
  const { data: groups, isError, refetch } = useQuery(myGroupsQuery);
  // The ID stays after closing, so that the closing dialog keeps what it shows.
  const [dialog, setDialog] = useState({ open: false, groupId: '' });

  function openDialog(): void {
    setDialog({ open: true, groupId: crypto.randomUUID() });
  }

  let list: ReactElement | null = null;
  if (groups !== undefined) {
    list = <GroupList groups={groups} onCreate={openDialog} />;
  } else if (!isError) {
    list = <GroupListSkeleton />;
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            My Groups
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Select a group to view your dashboard
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ReloadButton queryKey={groupsKey} />
          <Button
            variant="outline"
            leadingIcon={<Plus size={18} aria-hidden="true" />}
            disabled={!hydrated}
            onClick={openDialog}
          >
            New Group
          </Button>
        </div>
      </header>

      {isError && (
        <LoadError
          message="Couldn't load your Groups."
          stale={groups !== undefined}
          onRetry={() => void refetch()}
        />
      )}
      {list}

      <CreateGroupDialog
        key={dialog.groupId}
        open={dialog.open}
        groupId={dialog.groupId}
        onClose={() => {
          setDialog((current) => ({ ...current, open: false }));
        }}
      />
    </div>
  );
}
