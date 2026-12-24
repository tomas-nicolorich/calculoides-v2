import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { useQuery } from '@tanstack/react-query';
import { NoAccess } from '../groups/no-access.tsx';
import { LoadError } from '../ui/load-error.tsx';
import { ChangeOwnerDialog } from './change-owner-dialog.tsx';
import { DeleteGroupDialog } from './delete-group-dialog.tsx';
import { GroupSettings } from './group-settings.tsx';
import { MemberList, MemberListSkeleton } from './member-list.tsx';
import { membersQuery, type MembersPageData } from './queries.ts';

/** A part of the page, with the name of its tab. */
interface Section {
  name: string;
  content: ReactNode;
}

/**
 * Desktop shows every section, one under another. Phones show one at a time,
 * through tabs. CSS alone picks, so the first frame is already right.
 */
function Sections({ sections }: { sections: Section[] }): ReactElement {
  const [chosen, setChosen] = useState('');
  const tabbed = sections.length > 1;
  const current = sections.find((section) => section.name === chosen)?.name ?? sections[0]?.name;

  return (
    <>
      {tabbed && (
        <Tabs.Root
          value={current}
          onValueChange={(name: string) => {
            setChosen(name);
          }}
          className="md:hidden"
        >
          <Tabs.List className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
            {sections.map(({ name }) => (
              <Tabs.Tab
                key={name}
                value={name}
                className="-mb-px cursor-pointer border-b-2 border-transparent px-4 py-2 text-sm font-medium text-slate-500 dark:text-slate-400 data-active:border-brand-balance data-active:text-brand-balance"
              >
                {name}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.Root>
      )}
      {sections.map(({ name, content }) => (
        <div key={name} className={tabbed && name !== current ? 'hidden md:block' : undefined}>
          {content}
        </div>
      ))}
    </>
  );
}

/** The list, and for the Owner the settings of the Group. */
function Loaded({ groupId, page }: { groupId: string; page: MembersPageData }): ReactElement {
  const [draft, setDraft] = useState<string | null>(null);
  // `opening` stays after closing, so that the closing dialog keeps what it shows.
  const [dialog, setDialog] = useState({ open: false, opening: 0 });
  const [deletion, setDeletion] = useState({ open: false, opening: 0 });
  const isOwner = page.role === 'owner';
  const others = page.members.filter((member) => !member.isSelf);

  const sections: Section[] = [{ name: 'Members', content: <MemberList members={page.members} /> }];
  // Stays for someone who lost the role while typing, to keep what they typed.
  if (isOwner || draft !== null) {
    sections.push({
      name: 'Settings',
      content: (
        <GroupSettings
          groupId={groupId}
          name={page.name}
          draft={draft}
          onDraft={setDraft}
          onChangeOwner={
            isOwner && others.length > 0
              ? () => {
                  setDialog(({ opening }) => ({ open: true, opening: opening + 1 }));
                }
              : undefined
          }
          onDelete={
            isOwner
              ? () => {
                  setDeletion(({ opening }) => ({ open: true, opening: opening + 1 }));
                }
              : undefined
          }
        />
      ),
    });
  }

  return (
    <>
      <p className="-mt-4 text-sm text-slate-500 dark:text-slate-400 [overflow-wrap:anywhere]">
        {page.name}
      </p>
      <Sections sections={sections} />
      {/* Outside the settings, so that losing the role doesn't close it. */}
      <ChangeOwnerDialog
        key={dialog.opening}
        open={dialog.open}
        groupId={groupId}
        groupName={page.name}
        others={others}
        onClose={() => {
          setDialog((current) => ({ ...current, open: false }));
        }}
      />
      <DeleteGroupDialog
        key={`delete-${deletion.opening}`}
        open={deletion.open}
        groupId={groupId}
        groupName={page.name}
        onClose={() => {
          setDeletion((current) => ({ ...current, open: false }));
        }}
      />
    </>
  );
}

export function MembersPage({ groupId }: { groupId: string }): ReactElement {
  const { data: page, isError, refetch } = useQuery(membersQuery(groupId));

  let content: ReactElement | null = null;
  if (page === null) {
    content = <NoAccess />;
  } else if (page !== undefined) {
    content = <Loaded groupId={groupId} page={page} />;
  } else if (!isError) {
    content = <MemberListSkeleton />;
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
        Members
      </h1>
      {isError && (
        <LoadError
          message="Couldn't load the Members."
          stale={page !== undefined}
          onRetry={() => void refetch()}
        />
      )}
      {content}
    </div>
  );
}
