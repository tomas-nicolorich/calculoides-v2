import type { ComponentProps, ReactElement, ReactNode, SubmitEvent } from 'react';
import { Button } from './button.tsx';
import { FormError } from './form.tsx';
import { ResponsiveDialog } from './responsive-dialog.tsx';

interface FormDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** While true the dialog can't be closed or sent again, so that the outcome is seen. */
  pending: boolean;
  onSubmit: () => void;
  /** Why the last try didn't work, above the buttons. */
  failure: string | null;
  submit: {
    label: string;
    pendingLabel?: string;
    variant?: ComponentProps<typeof Button>['variant'];
    /** For another reason than a save on its way. */
    disabled: boolean;
  };
  /** The fields. None, to ask for a confirmation. */
  children?: ReactNode;
  /** A further action, left of Cancel. */
  extra?: ReactNode;
  /** What Cancel does, when it isn't closing the dialog. */
  onCancel?: () => void;
}

/** A dialog with a form, and Cancel next to the button that sends it. */
export function FormDialog({
  open,
  onClose,
  title,
  description,
  pending,
  onSubmit,
  failure,
  submit: { label, pendingLabel = 'Saving…', variant = 'balance', disabled },
  children,
  extra,
  onCancel = onClose,
}: FormDialogProps): ReactElement {
  function send(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSubmit();
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending) {
          onClose();
        }
      }}
      title={title}
      description={description}
      hideCloseButton
    >
      <form onSubmit={send} className="space-y-4">
        {children}

        <FormError message={failure} className="text-left" />

        <div className="flex gap-3">
          {extra}
          <Button variant="outline" className="flex-1" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" variant={variant} className="flex-1" disabled={pending || disabled}>
            {pending ? pendingLabel : label}
          </Button>
        </div>
      </form>
    </ResponsiveDialog>
  );
}
