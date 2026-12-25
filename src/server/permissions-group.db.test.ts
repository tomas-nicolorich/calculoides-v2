// Who may do what with a Group, its Members, its Invitations and its Savings
// Goals. How the table is tried is in test/permissions.ts.
import { goalRows } from '../../test/goal-rows.ts';
import { groupRows } from '../../test/group-rows.ts';
import { tryRows } from '../../test/permissions.ts';

tryRows([...groupRows, ...goalRows]);
