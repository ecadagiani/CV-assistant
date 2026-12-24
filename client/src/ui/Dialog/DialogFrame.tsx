import type { ComponentProps, ReactNode } from 'react';

import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import * as Styled from './styles';

type DialogFrameProps = {
  children: ReactNode;
  className?: string | undefined;
  /** Before the button that closes the dialog. */
  header: ReactNode;
  /** What a screen reader calls the dialog. */
  label: string;
  /** Called once the dialog is closed: its parent then stops rendering it. */
  onClose: () => void;
  onKeyDown?: ComponentProps<'dialog'>['onKeyDown'];
};

/**
 * A modal <dialog>, open while it is mounted: its parent holds a `useDialogState`. The browser does the rest: Escape, a
 * press outside and the back gesture of Android close it, the page behind is inert, and its opener gets the focus back.
 */
function DialogFrame({ children, className, header, label, onClose, onKeyDown }: DialogFrameProps) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // a layout effect: its cleanup runs while the dialog is still in the page, where closing it gives the focus back
  useLayoutEffect(function openDialog() {
    const dialog = dialogRef.current;
    dialog?.showModal();
    // showModal focuses the first control, which in a viewer is the button to the previous picture
    closeButtonRef.current?.focus();
    return () => dialog?.close();
  }, []);

  // in the body: React can move the parent among its siblings, and a dialog that moves stops being modal
  return createPortal(
    <Styled.Frame
      aria-label={label}
      className={className}
      closedby="any"
      onClose={({ currentTarget }) => {
        // the event comes later: in development, StrictMode has opened the dialog again by then
        if (!currentTarget.open) onClose();
      }}
      onKeyDown={onKeyDown}
      ref={dialogRef}
    >
      <Styled.Header>
        {header}
        <Styled.CloseButton
          glyph="close"
          label={t('Close')}
          onClick={() => dialogRef.current?.close()}
          ref={closeButtonRef}
        />
      </Styled.Header>
      {children}
    </Styled.Frame>,
    document.body,
  );
}

export default DialogFrame;
