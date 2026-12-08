import type { ReactNode } from 'react';

import { Transition } from '@headlessui/react';

import { useScrollChatToBottom } from 'src/hooks/useChatScroll';

import { FormTransitionContainer } from './styles';

function FormTransition({ children, show }: { children: ReactNode; show: boolean }) {
  const scrollChatToBottom = useScrollChatToBottom();

  return (
    <Transition
      $isSelected={show}
      afterEnter={() => {
        scrollChatToBottom();
      }}
      as={FormTransitionContainer}
      enter="transition-enter"
      enterFrom="transition-enterFrom"
      enterTo="transition-enterTo"
      leave="transition-leave"
      leaveFrom="transition-leaveFrom"
      leaveTo="transition-leaveTo"
      show={show}
    >
      {children}
    </Transition>
  );
}

export default FormTransition;
