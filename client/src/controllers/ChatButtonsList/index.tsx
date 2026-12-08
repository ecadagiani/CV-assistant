import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import type { StoredButton } from 'src/store/buttons';

import { useResponseWaitingWithTimeout } from 'src/chat/inputFocus';
import { useSocket } from 'src/chat/socket/useSocket';
import { buttonsState } from 'src/store/buttons';

import * as Styled from './styles';

function ChatButton({ id, payload, text }: StoredButton) {
  const { i18n } = useTranslation();
  const { isConnected, sendDefaultMessage } = useSocket();
  const disabledForResponseWaiting = useResponseWaitingWithTimeout();

  const textToDisplay = typeof text === 'object' ? (i18n.language === 'fr' ? text.fr : text.en) : text;

  const handleClick = () => {
    if (!isConnected || disabledForResponseWaiting) {
      return;
    }
    sendDefaultMessage({ payload, text: textToDisplay });
  };

  return (
    <Styled.Button
      aria-label={textToDisplay}
      disabled={!isConnected || disabledForResponseWaiting}
      key={id}
      onClick={handleClick}
      role="button"
      type="button"
    >
      {textToDisplay}
    </Styled.Button>
  );
}

function ChatButtonsList() {
  const buttons = useAtomValue(buttonsState);

  return (
    <Styled.ButtonContainer>
      {buttons.map((button) => (
        <ChatButton id={button.id} key={button.id} payload={button.payload} text={button.text} />
      ))}
    </Styled.ButtonContainer>
  );
}

export default ChatButtonsList;
