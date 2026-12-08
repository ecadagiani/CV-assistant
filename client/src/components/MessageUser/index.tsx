import { useAtomValue } from 'jotai';
import React from 'react';
import { useTranslation } from 'react-i18next';

import type { HistoryUserMessage } from 'contract/payloads';

import { USER_MESSAGE_TYPE } from 'src/constants';
import { showAllConversationsState } from 'src/store/chat';

import MessageBubble from '../MessageBubble';
import { Splitter, SplitterText } from './styles';

function ConversationSplitter({ date }: { date: Date }) {
  const { i18n } = useTranslation();
  return (
    <Splitter>
      <SplitterText>
        {date.toLocaleString(i18n.language, {
          day: 'numeric',
          hour: 'numeric',
          minute: 'numeric',
          month: 'numeric',
        })}
      </SplitterText>
    </Splitter>
  );
}

function MessageUser({
  data,
  date,
  isOwn = true,
}: {
  data: HistoryUserMessage;
  date: Date;
  isOwn?: boolean | undefined;
}) {
  const { t } = useTranslation();
  const showAllConversations = useAtomValue(showAllConversationsState);

  let text = '';
  switch (data.type) {
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL:
      text = t('userMessage:cancel_simple_contact');
      break;
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND:
      text = t('userMessage:send_simple_contact', { ...data.content });
      break;
    case USER_MESSAGE_TYPE.DEFAULT:
      text = data.content?.text ?? '';
      break;
    case USER_MESSAGE_TYPE.INITIATE:
      if (!showAllConversations) return null;
      return <ConversationSplitter date={date} />;
    case undefined:
    default:
      return null;
  }
  return <MessageBubble date={date} isOwn={isOwn} text={text} />;
}

const MemoizedMessageUser = React.memo(MessageUser);
export default MemoizedMessageUser;
