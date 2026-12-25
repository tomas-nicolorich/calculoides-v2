// Who may do what with Transfers. How the table is tried is in test/permissions.ts.
import { tryRows } from '../../test/permissions.ts';
import { transferRows } from '../../test/record-rows.ts';

tryRows(transferRows);
