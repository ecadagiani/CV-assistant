import type { ComponentProps, ReactNode } from 'react';

import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import * as Styled from './styles';

type DialogFrameProps = {
  children: ReactNode;
  className?: string | undefined;
  /** What stands before the key that closes. */
  header: ReactNode;
  /** The name of the dialog for a screen reader. */
  label: string;
  /** The dialog is closed: the parent stops rendering it. */
  onClose: () => void;
  onKeyDown?: ComponentProps<'dialog'>['onKeyDown'];
};

/**
 * A modal <dialog> that is open while it is mounted: the parent holds one state, whether it is open. The browser makes
 * the page behind it inert, closes it on Escape, on a press outside and on the back gesture of Android, and gives the
 * focus back to what had it. In Safari, that is not the button that a mouse opened it with: a click gives no focus there.
 */
function DialogFrame({ children, className, header, label, onClose, onKeyDown }: DialogFrameProps) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // a layout effect: its cleanup runs while the dialog is still in the page, where closing it gives the focus back
  useLayoutEffect(function openDialog() {
    const dialog = dialogRef.current;
    dialog?.showModal();
    // showModal gives the focus to the first control, which in a viewer is the key of the previous picture
    closeButtonRef.current?.focus();
    return () => dialog?.close();
  }, []);

  // in the body: React may move the parent among its siblings, and a dialog that moves in the page stops being modal
  return createPortal(
    <Styled.Frame
      aria-label={label}
      className={className}
      closedby="any"
      onClose={({ currentTarget }) => {
        // the event comes after the close: in development, StrictMode has opened the dialog again by then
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
