import { Transition } from '@headlessui/react';
import PropTypes from 'prop-types';

import { useScrollChatToBottom } from 'src/hooks/useChatScroll';

import { FormTransitionContainer } from './styles';

function FormTransition({ children, show }) {
  const scrollChatToBottom = useScrollChatToBottom();

  return (
    <Transition
      $isSelected={show}
      afterEnter={scrollChatToBottom}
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
FormTransition.propTypes = {
  children: PropTypes.node.isRequired,
  show: PropTypes.bool.isRequired,
};

export default FormTransition;
