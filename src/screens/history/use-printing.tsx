// "Print Monthly Plan" and "Print Monthly Report" on a month's page, which every
// Member is offered. They open the browser's print window on a document that is
// in the page all along, so that the browser's own menu prints it too.
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { Printer } from 'lucide-react';
import { today } from '../../calendar/today.ts';
import type { FullMonth } from '../month/queries.ts';
import { Button } from '../ui/button.tsx';
import {
  type DocumentKind,
  documentNames,
  MonthlyDocument,
} from './documents/monthly-document.tsx';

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

export function usePrinting(
  month: string,
  page: FullMonth | null | undefined,
  /** False once an undo is confirmed, even if the page couldn't load it. */
  stillArchived: boolean,
): {
  /** For the page's header. */
  buttons: ReactElement | null;
  /** Goes beside the page, and shows on paper only. */
  document: ReactElement | null;
} {
  const [chosen, setChosen] = useState<DocumentKind | null>(null);
  const [printedOn, renewDay] = usePrintDay();
  if (page === null || page === undefined) {
    return { buttons: null, document: null };
  }

  // Only an archived month has a Report, made of an Archive's figures, and it is
  // what its menu prints.
  const hasReport = page.isArchived && stillArchived;
  const kinds: DocumentKind[] = hasReport ? ['plan', 'report'] : ['plan'];
  const kind: DocumentKind = hasReport ? (chosen ?? 'report') : 'plan';
  const print = (asked: DocumentKind): void => {
    // The print window takes the page as it is, so the document goes in first.
    flushSync(() => {
      setChosen(asked);
      renewDay();
    });
    window.print();
  };

  return {
    buttons: (
      <>
        {kinds.map((asked) => (
          <Button
            key={asked}
            variant="outline"
            leadingIcon={<Printer size={16} aria-hidden="true" />}
            onClick={() => {
              print(asked);
            }}
          >
            Print {documentNames[asked]}
          </Button>
        ))}
      </>
    ),
    document: (
      <MonthlyDocument
        kind={kind}
        groupName={page.groupName}
        month={month}
        printedOn={printedOn}
        data={page}
      />
    ),
  };
}
