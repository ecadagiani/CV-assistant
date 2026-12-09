import { useTranslation } from 'react-i18next';

import type { HistoryUserMessage } from '@cv-assistant/contract/payloads.ts';

import { USER_MESSAGE_TYPE } from 'src/constants';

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
  showConversationStart = false,
}: {
  data: HistoryUserMessage;
  date: Date;
  isOwn?: boolean | undefined;
  /** Whether a message that starts a conversation shows its date, as a splitter between conversations. */
  showConversationStart?: boolean | undefined;
}) {
  const { t } = useTranslation();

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
      if (!showConversationStart) return null;
      return <ConversationSplitter date={date} />;
    case undefined:
    default:
      return null;
  }
  return <MessageBubble date={date} isOwn={isOwn} text={text} />;
}

export default MessageUser;
