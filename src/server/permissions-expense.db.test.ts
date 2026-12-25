// Who may do what with Expenses. How the table is tried is in test/permissions.ts.
import { tryRows } from '../../test/permissions.ts';
import { expenseRows } from '../../test/record-rows.ts';

tryRows(expenseRows);
