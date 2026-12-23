import { createFileRoute } from '@tanstack/react-router';
import { MyGroups } from '../../screens/groups/my-groups.tsx';

export const Route = createFileRoute('/_app/groups')({ component: MyGroups });
