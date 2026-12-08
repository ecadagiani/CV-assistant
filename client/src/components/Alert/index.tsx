import type { ReactNode } from 'react';

import Modal from 'src/components/Modal';

import {
  AlertButtonCancel,
  AlertButtonConfirm,
  AlertButtonContainer,
  AlertContainer,
  AlertText,
  AlertTitle,
} from './styles';

interface AlertProps {
  /** Replaces the cancel and confirm buttons. */
  buttons?: ReactNode;
  cancelButtonText?: ReactNode;
  confirmButtonText: ReactNode;
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  showCancelButton?: boolean | undefined;
  text?: ReactNode;
  title: ReactNode;
}

function Alert({
  buttons = null,
  cancelButtonText = null,
  confirmButtonText,
  isOpen,
  onCancel,
  onConfirm,
  showCancelButton = false,
  text = null,
  title,
}: AlertProps) {
  return (
    <Modal isOpen={isOpen} onClose={onCancel} size="small" withCloseButton={false}>
      <AlertContainer>
        <AlertTitle>{title}</AlertTitle>
        {text && <AlertText>{text}</AlertText>}
        {buttons ? (
          <AlertButtonContainer>{buttons}</AlertButtonContainer>
        ) : (
          <AlertButtonContainer>
            {showCancelButton && <AlertButtonCancel onClick={onCancel}>{cancelButtonText}</AlertButtonCancel>}
            <AlertButtonConfirm onClick={onConfirm}>{confirmButtonText}</AlertButtonConfirm>
          </AlertButtonContainer>
        )}
      </AlertContainer>
    </Modal>
  );
}

export default Alert;
