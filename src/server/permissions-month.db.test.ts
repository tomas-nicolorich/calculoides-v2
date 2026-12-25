// Who may do what with a month: its figures, incomes, Budget Categories and
// Archive. How the table is tried is in test/permissions.ts.
import { monthRows } from '../../test/month-rows.ts';
import { tryRows } from '../../test/permissions.ts';

tryRows(monthRows);
