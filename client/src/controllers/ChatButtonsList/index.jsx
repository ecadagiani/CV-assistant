import PropTypes from 'prop-types';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useRecoilValue } from 'recoil';

import { useResponseWaitingWithTimeout } from 'src/hooks/inputHooks';
import { useSocket } from 'src/hooks/useSocket';
import { buttonsState } from 'src/store/buttons';

import * as Styled from './styles';

function ChatButton({ id, payload, text }) {
  const { i18n } = useTranslation();
  const { isConnected, sendDefaultMessage } = useSocket();
  const disabledForResponseWaiting = useResponseWaitingWithTimeout();

  const textToDisplay = useMemo(() => {
    if (typeof text === 'object') {
      return i18n.language === 'fr' ? text.fr : text.en;
    }
    return text;
  }, [i18n.language, text]);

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

ChatButton.propTypes = {
  id: PropTypes.string.isRequired,
  payload: PropTypes.string.isRequired,
  text: PropTypes.oneOfType([
    PropTypes.string,
    PropTypes.shape({
      en: PropTypes.string,
      fr: PropTypes.string,
    }),
  ]).isRequired,
};

function ChatButtonsList() {
  const buttons = useRecoilValue(buttonsState);

  return (
    <Styled.ButtonContainer>
      {buttons.map((button) => (
        <ChatButton id={button.id} key={button.id} payload={button.payload} text={button.text} />
      ))}
    </Styled.ButtonContainer>
  );
}

const MemoizedChatButtonsList = React.memo(ChatButtonsList);
export default MemoizedChatButtonsList;
