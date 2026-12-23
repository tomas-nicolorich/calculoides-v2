import { createFileRoute } from '@tanstack/react-router';
import { GroupsPlaceholder } from '../../screens/groups-placeholder.tsx';

export const Route = createFileRoute('/_app/groups')({ component: GroupsPlaceholder });
