import PropTypes from 'prop-types';
import { useCallback } from 'react';
import { useSetRecoilState } from 'recoil';

import { INPUT_TYPE } from 'src/constants';
import { useChatInputFocus, useSetInputType } from 'src/hooks/inputHooks';
import { useSocket } from 'src/hooks/useSocket';
import { inputValueStateFamily } from 'src/store/input';

import { IntentLinkButton } from './styles';

function IntentLink({ autoSend: _autoSend = 'true', children, input, payload = undefined }) {
  const autoSend = _autoSend === 'true';
  const setInput = useSetRecoilState(inputValueStateFamily(INPUT_TYPE.DEFAULT));
  const setInputType = useSetInputType(INPUT_TYPE.DEFAULT);
  const focusChatInput = useChatInputFocus();
  const { sendDefaultMessage } = useSocket();

  const onClick = useCallback(() => {
    setInputType(INPUT_TYPE.DEFAULT);
    if (autoSend) {
      sendDefaultMessage({ payload, text: input });
      // If we send an message, reset the input to make like the form submit
      setInput({ payload: '', value: '' });
    } else {
      setInput({ payload, value: input });
      focusChatInput();
    }
  }, [setInputType, setInput, sendDefaultMessage, focusChatInput, input, autoSend, payload]);

  return (
    <IntentLinkButton onClick={onClick} type="button">
      {children}
    </IntentLinkButton>
  );
}

IntentLink.propTypes = {
  autoSend: PropTypes.string,
  children: PropTypes.node.isRequired,
  input: PropTypes.string.isRequired,
  payload: PropTypes.any,
};

export default IntentLink;
