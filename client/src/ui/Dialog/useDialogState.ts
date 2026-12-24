import { useState } from 'react';

type DialogState = {
  close: () => void;
  isOpen: boolean;
  /** Takes what opens the dialog, to give the focus back to it. */
  open: (opener: HTMLElement | null) => void;
};

/** Whether a dialog is open: its parent renders it only then. */
export function useDialogState(): DialogState {
  const [isOpen, setIsOpen] = useState(false);

  const open = (opener: HTMLElement | null) => {
    // a dialog that closes gives the focus back to what had it, and in Safari a pressed button does not have it
    opener?.focus({ preventScroll: true });
    setIsOpen(true);
  };
  const close = () => {
    setIsOpen(false);
  };

  return { close, isOpen, open };
}
