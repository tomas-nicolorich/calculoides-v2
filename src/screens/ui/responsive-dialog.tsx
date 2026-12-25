import type { ReactElement, ReactNode } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';

interface ResponsiveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  hideCloseButton?: boolean;
  children: ReactNode;
}

/** A bottom sheet on phones and a centred dialog from 768px. It never goes on paper. */
export function ResponsiveDialog({
  open,
  onOpenChange,
  title,
  description,
  hideCloseButton = false,
  children,
}: ResponsiveDialogProps): ReactElement {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-900/80 backdrop-blur-sm transition-opacity duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0 print:hidden" />
        <Dialog.Popup className="fixed inset-x-0 bottom-0 z-50 max-h-[90vh] overflow-y-auto rounded-t-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-xl transition-[translate,opacity,scale] duration-200 ease-out data-starting-style:translate-y-full data-ending-style:translate-y-full md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:w-full md:max-w-md md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl md:pb-6 md:data-starting-style:-translate-y-1/2 md:data-starting-style:scale-95 md:data-starting-style:opacity-0 md:data-ending-style:-translate-y-1/2 md:data-ending-style:scale-95 md:data-ending-style:opacity-0 print:hidden">
          <div className="flex flex-col space-y-2 text-center sm:text-left">
            <Dialog.Title className="text-lg font-semibold leading-none tracking-tight text-slate-900 dark:text-white">
              {title}
            </Dialog.Title>
            {description !== undefined && (
              <Dialog.Description className="text-sm text-slate-500 dark:text-slate-400">
                {description}
              </Dialog.Description>
            )}
          </div>
          <div className="mt-4">{children}</div>
          {!hideCloseButton && (
            <Dialog.Close className="absolute right-4 top-4 rounded-sm text-slate-500 opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-balance">
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </Dialog.Close>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
