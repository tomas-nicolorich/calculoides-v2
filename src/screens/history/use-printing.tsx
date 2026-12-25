// "Print Monthly Plan" and "Print Monthly Report" on a month's page, which every
// Member is offered. A button loads the month again, and then opens the browser's
// print window on a document that is in the page all along, so that the
// browser's own menu prints it too.
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { Printer } from 'lucide-react';
import { monthName } from '../../calendar/months.ts';
import { today } from '../../calendar/today.ts';
import type { FullMonth } from '../month/queries.ts';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import {
  type DocumentKind,
  documentNames,
  MonthlyDocument,
} from './documents/monthly-document.tsx';

/** What the page holds of its month, as `useQuery` gives it. */
interface LoadedMonth {
  data: FullMonth | null | undefined;
  /** The last load failed. */
  isError: boolean;
  refetch: () => Promise<{ data: FullMonth | null | undefined; isError: boolean }>;
}

/** Today, asked again as each print starts: a page can stay open past midnight. */
function usePrintDay(): [string, () => void] {
  const [day, setDay] = useState(today);
  const renew = (): void => {
    setDay(today());
  };
  useEffect(() => {
    // The browser lays the page out as soon as the event is over.
    const beforePrint = (): void => {
      flushSync(() => {
        setDay(today());
      });
    };
    window.addEventListener('beforeprint', beforePrint);
    return () => {
      window.removeEventListener('beforeprint', beforePrint);
    };
  }, []);
  return [day, renew];
}

/** Says whether the page was left, which a load on its way doesn't know. */
function useLeft(): () => boolean {
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);
  return () => left.current;
}

/** Loads the month again, and only then opens the print window on a document. */
function usePrintWindow(reload: LoadedMonth['refetch'], renewDay: () => void) {
  const [chosen, setChosen] = useState<DocumentKind | null>(null);
  const [loading, setLoading] = useState<DocumentKind | null>(null);
  const [reportRefused, setReportRefused] = useState(false);
  const hasLeft = useLeft();

  async function print(asked: DocumentKind): Promise<void> {
    setLoading(asked);
    setReportRefused(false);
    // A failed load resolves too, with what the page held.
    const { data, isError } = await reload();
    if (hasLeft()) {
      return;
    }
    const isOpenAgain = asked === 'report' && !isError && data?.isArchived === false;
    // `null` says the Group has no such month, and the page leaves for History.
    if (data === null || isOpenAgain) {
      setLoading(null);
      setReportRefused(isOpenAgain);
      return;
    }
    // The print window takes the page as it is, so the document goes in first.
    flushSync(() => {
      setLoading(null);
      setChosen(asked);
      renewDay();
    });
    window.print();
  }

  return {
    chosen,
    loading,
    reportRefused,
    print: (asked: DocumentKind): void => {
      void print(asked);
    },
    dismiss: (): void => {
      setReportRefused(false);
    },
  };
}

export function usePrinting(
  month: string,
  { data: page, isError, refetch }: LoadedMonth,
  /** False once an undo is confirmed, even if the page couldn't load it. */
  stillArchived: boolean,
): {
  /** For the page's header. */
  buttons: ReactElement | null;
  /** For under the header. */
  message: ReactElement | null;
  /** Goes beside the page, and shows on paper only. */
  document: ReactElement | null;
} {
  const [printedOn, renewDay] = usePrintDay();
  const { chosen, loading, reportRefused, print, dismiss } = usePrintWindow(refetch, renewDay);
  if (page === null || page === undefined) {
    return { buttons: null, message: null, document: null };
  }

  // Only an archived month has a Report, made of an Archive's figures, and it is
  // what its menu prints.
  const hasReport = page.isArchived && stillArchived;
  const kinds: DocumentKind[] = hasReport ? ['plan', 'report'] : ['plan'];
  const kind: DocumentKind = hasReport ? (chosen ?? 'report') : 'plan';

  return {
    buttons: (
      <>
        {kinds.map((asked) => (
          <Button
            key={asked}
            variant="outline"
            leadingIcon={<Printer size={16} aria-hidden="true" />}
            disabled={loading !== null}
            onClick={() => {
              print(asked);
            }}
          >
            {loading === asked ? 'Preparing…' : `Print ${documentNames[asked]}`}
          </Button>
        ))}
      </>
    ),
    message:
      reportRefused && !hasReport ? (
        <Alert onDismiss={dismiss}>
          {monthName(month)} is open again, so there is no Monthly Report to print.
        </Alert>
      ) : null,
    document: (
      <MonthlyDocument
        kind={kind}
        groupName={page.groupName}
        month={month}
        printedOn={printedOn}
        isStale={isError}
        data={page}
      />
    ),
  };
}
