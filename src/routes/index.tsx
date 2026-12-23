import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { fetchGroups } from '../server/groups.functions.ts';

export const Route = createFileRoute('/')({
  loader: () => fetchGroups(),
  component: Home,
});

function Home(): ReactElement {
  const groups = Route.useLoaderData();
  return (
    <main>
      <h1>Calculoides</h1>
      {groups.length === 0 ? (
        <p>No Groups yet.</p>
      ) : (
        <ul>
          {groups.map((group) => (
            <li key={group.id}>{group.name}</li>
          ))}
        </ul>
      )}
    </main>
  );
}
