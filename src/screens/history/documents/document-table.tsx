// The plain tables of the printed documents: black on white, and no row is cut
// between two pages. The browser repeats the column names on each page.
import { useId } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { cn } from '../../ui/cn.ts';

export interface Column {
  name: string;
  /** Tells apart two columns that can have the same name. */
  key?: string;
  /** Its share of the page's width. Columns without one share the rest. */
  width?: string;
  /** Amounts and percentages line up on the right. */
  isNumber?: boolean;
}

interface Row {
  key: string;
  /** One for each column. */
  cells: ReactNode[];
}

const cellClass = (column: Column | undefined) =>
  cn(
    'px-1 py-1 align-top first:pl-0 last:pr-0 [overflow-wrap:anywhere]',
    column?.isNumber === true ? 'text-right tabular-nums' : 'text-left',
  );

function Cells({ columns, cells }: { columns: Column[]; cells: ReactNode[] }): ReactElement {
  return (
    <>
      {columns.map((column, index) => (
        <td key={column.key ?? column.name} className={cellClass(column)}>
          {cells[index]}
        </td>
      ))}
    </>
  );
}

export function DocumentTable({
  columns,
  rows,
  totals,
}: {
  columns: Column[];
  rows: Row[];
  /** The cells of a last row that adds up the others. */
  totals?: ReactNode[];
}): ReactElement {
  return (
    // A fixed layout never gets wider than the page: long words wrap instead.
    <table className="w-full table-fixed border-collapse">
      <thead className="break-inside-avoid">
        <tr className="border-b border-black">
          {columns.map((column) => (
            <th
              key={column.key ?? column.name}
              scope="col"
              className={cn(cellClass(column), column.width, 'font-semibold')}
            >
              {column.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="break-inside-avoid border-b border-black/25">
            <Cells columns={columns} cells={row.cells} />
          </tr>
        ))}
        {totals !== undefined && (
          // A row of the body, because a table's foot would repeat on each page.
          // Never alone at the top of a page.
          <tr className="break-inside-avoid break-before-avoid border-t border-black font-semibold">
            <Cells columns={columns} cells={totals} />
          </tr>
        )}
      </tbody>
    </table>
  );
}

/** A part of a document, named by its heading. */
export function DocumentSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}): ReactElement {
  const heading = useId();
  return (
    <section aria-labelledby={heading} className="mt-5">
      <h2 id={heading} className="mb-1 break-after-avoid text-[11pt] font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}
