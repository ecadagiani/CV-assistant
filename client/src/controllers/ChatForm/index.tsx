import { useAtomValue } from 'jotai';
import { useEffect, useEffectEvent, useRef } from 'react';

import { useScrollChatToBottom } from 'src/chat/scroll';
import { INPUT_TYPE } from 'src/constants';
import FormContactSimple from 'src/controllers/FormContactSimple';
import FormDefault from 'src/controllers/FormDefault';
import { inputTypeState } from 'src/store/input';

import * as Styled from './styles';

/** The form that the server asks for. */
function ChatForm() {
  const { type } = useAtomValue(inputTypeState);
  const isContact = type === INPUT_TYPE.CONTACT_SIMPLE;
  const shownType = useRef(type);
  const scrollChatToBottom = useEffectEvent(useScrollChatToBottom());

  useEffect(
    function showAnswerAboveNewForm() {
      if (shownType.current === type) return;
      shownType.current = type;
      scrollChatToBottom();
    },
    [type],
  );

  return (
    <Styled.LightForm $isContact={isContact}>{isContact ? <FormContactSimple /> : <FormDefault />}</Styled.LightForm>
  );
}

export default ChatForm;
