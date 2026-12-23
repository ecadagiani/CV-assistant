import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import type { StoredButton } from 'src/store/buttons';

import { useSocket } from 'src/chat/socket/useSocket';
import { INPUT_TYPE } from 'src/constants';
import { buttonsState } from 'src/store/buttons';
import { incognitoState, isChatWaitingState } from 'src/store/chat';
import { isOfflineState } from 'src/store/connection';
import { inputTypeState } from 'src/store/input';
import { localize } from 'src/utils/localize';

import * as Styled from './styles';

function Reply({ payload, text }: Omit<StoredButton, 'id'>) {
  const { i18n } = useTranslation();
  const { sendDefaultMessage } = useSocket();
  const isIncognito = useAtomValue(incognitoState);
  const isOffline = useAtomValue(isOfflineState);
  const displayedText = localize(text, i18n.language);

  return (
    <Styled.Reply
      disabled={isOffline || isIncognito}
      onClick={() => {
        sendDefaultMessage({ payload, text: displayedText });
      }}
    >
      {displayedText}
    </Styled.Reply>
  );
}

/** What the visitor can ask in one press. Nothing to press while an answer is on its way. */
function Replies() {
  const buttons = useAtomValue(buttonsState);
  const isChatWaiting = useAtomValue(isChatWaitingState);
  const { type } = useAtomValue(inputTypeState);
  if (type === INPUT_TYPE.CONTACT_SIMPLE) return null;

  return (
    <Styled.Replies>
      {!isChatWaiting && buttons.map((button) => <Reply key={button.id} payload={button.payload} text={button.text} />)}
    </Styled.Replies>
  );
}

export default Replies;
