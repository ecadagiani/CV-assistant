import type { FocusEvent } from 'react';

import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import type { StoredButton } from 'src/store/buttons';

import { useSocket } from 'src/chat/connection/useSocket';
import { useFocusAfterPress } from 'src/chat/inputFocus';
import { useLanguage } from 'src/i18n';
import { buttonsState } from 'src/store/buttons';
import { incognitoState, isChatWaitingState } from 'src/store/chat';
import { isOfflineState } from 'src/store/connection';
import { isContactFormOpenState } from 'src/store/contact';
import { localize } from 'src/utils/localize';

import { replyLabelKey } from './replyLabel';
import * as Styled from './styles';

/** The row scrolls sideways, and a browser stops as soon as it shows a part. A press must not move what it presses. */
function showWholeReply({ currentTarget }: FocusEvent<HTMLElement>) {
  if (currentTarget.matches(':focus-visible')) currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/** Shows a short label where one exists. The press sends the whole text of the server, which the conversation keeps. */
function Reply({ payload, text }: Omit<StoredButton, 'id'>) {
  const { t } = useTranslation();
  const { sendDefaultMessage } = useSocket();
  const isOffline = useAtomValue(isOfflineState);
  const focusAfterPress = useFocusAfterPress();
  const fullText = localize(text, useLanguage());
  const labelKey = replyLabelKey(payload);

  return (
    <Styled.Reply
      aria-disabled={isOffline || undefined}
      onClick={() => {
        if (isOffline) return;
        focusAfterPress(() => {
          sendDefaultMessage({ payload, text: fullText });
        });
      }}
      onFocus={showWholeReply}
    >
      {labelKey ? t(labelKey) : fullText}
    </Styled.Reply>
  );
}

/**
 * What the visitor can ask in one press. Nothing to press while an answer is on its way: the replies then keep their
 * place, for the text above not to move.
 */
function Replies() {
  const { t } = useTranslation();
  const buttons = useAtomValue(buttonsState);
  const isChatWaiting = useAtomValue(isChatWaitingState);
  const isIncognito = useAtomValue(incognitoState);
  const isContactFormOpen = useAtomValue(isContactFormOpenState);

  if (isContactFormOpen || isIncognito) return null;

  return (
    <Styled.Replies $isWaiting={isChatWaiting} aria-label={t('Suggested replies')} role="group">
      {buttons.map((button) => (
        <Reply key={button.id} payload={button.payload} text={button.text} />
      ))}
    </Styled.Replies>
  );
}

export default Replies;
