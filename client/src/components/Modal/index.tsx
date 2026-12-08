import type { ReactNode } from 'react';

import { Description, Dialog, DialogTitle, Transition, TransitionChild } from '@headlessui/react';
import { Fragment } from 'react';

import CloseIcon from 'src/assets/icons/close.svg?react';

import * as Styled from './styles';

interface ModalProps {
  /** Shown beside the close button. */
  buttons?: ReactNode;
  children?: ReactNode;
  isOpen: boolean;
  onClose: () => void;
  size?: Styled.ModalSize | undefined;
  withCloseButton?: boolean | undefined;
  withOverlay?: boolean | undefined;
  withPanelStyle?: boolean | undefined;
}

function Modal({
  buttons = null,
  children = null,
  isOpen,
  onClose,
  size = 'medium',
  withCloseButton = true,
  withOverlay = true,
  withPanelStyle = true,
}: ModalProps) {
  return (
    <Transition as={Fragment} show={isOpen}>
      <Dialog onClose={onClose}>
        {withOverlay && (
          <TransitionChild
            as={Fragment}
            enter="transition-enter"
            enterFrom="transition-enterFrom"
            enterTo="transition-enterTo"
            leave="transition-leave"
            leaveFrom="transition-leaveFrom"
            leaveTo="transition-leaveTo"
          >
            <Styled.Overlay aria-hidden="true" />
          </TransitionChild>
        )}
        <Styled.ScrollContainer>
          <Styled.CenterContainer>
            <TransitionChild
              as={Fragment}
              enter="transition-enter"
              enterFrom="transition-enterFrom"
              enterTo="transition-enterTo"
              leave="transition-leave"
              leaveFrom="transition-leaveFrom"
              leaveTo="transition-leaveTo"
            >
              <Styled.Panel $size={size} $withPanelStyle={withPanelStyle}>
                <Styled.ModalButtonsContainer>
                  {withCloseButton && (
                    <Styled.CloseModalButton onClick={onClose}>
                      <CloseIcon />
                    </Styled.CloseModalButton>
                  )}
                  {buttons}
                </Styled.ModalButtonsContainer>
                {children}
              </Styled.Panel>
            </TransitionChild>
          </Styled.CenterContainer>
        </Styled.ScrollContainer>
      </Dialog>
    </Transition>
  );
}

Modal.Title = DialogTitle;
Modal.Description = Description;
Modal.Card = Styled.ModalCard;
Modal.Button = Styled.ModalButton;

export default Modal;
