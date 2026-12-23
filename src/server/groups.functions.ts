import { createServerFn } from '@tanstack/react-start';
import { listGroups } from './groups.ts';

export const fetchGroups = createServerFn({ method: 'GET' }).handler(() => listGroups());
