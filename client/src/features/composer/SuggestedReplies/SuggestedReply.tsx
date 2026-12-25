import type { FocusEvent } from 'react';

import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import type { ChatButton } from '@cv-assistant/contract/payloads.ts';

import { useConversationActions } from 'src/chat/connection/useConversationActions';
import { useFocusAfterPress } from 'src/chat/inputFocus';
import { useLanguage } from 'src/i18n';
import { isOfflineState } from 'src/store/connection';
import { localize } from 'src/utils/localize';

import { getReplyLabelKey } from './replyLabel';
import * as Styled from './styles';

/** Only for the keyboard: a browser stops scrolling the row as soon as a part of the reply shows. */
function showWholeReply({ currentTarget }: FocusEvent<HTMLElement>) {
  if (currentTarget.matches(':focus-visible')) currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/** Shows a short label where one exists, but sends the whole text, which the conversation keeps. */
function SuggestedReply({ payload, text }: ChatButton) {
  const { t } = useTranslation();
  const { askQuestion } = useConversationActions();
  const focusAfterPress = useFocusAfterPress();
  const isOffline = useAtomValue(isOfflineState);
  const fullText = localize(text, useLanguage());
  const labelKey = getReplyLabelKey(payload);

  const sendReply = () => {
    if (isOffline) return;
    focusAfterPress(() => {
      askQuestion({ payload, text: fullText });
    });
  };

  return (
    <Styled.SuggestedReply aria-disabled={isOffline || undefined} onClick={sendReply} onFocus={showWholeReply}>
      {labelKey ? t(labelKey) : fullText}
    </Styled.SuggestedReply>
  );
}

export default SuggestedReply;
