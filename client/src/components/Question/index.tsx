import type { TFunction } from 'i18next';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { HistoryUserMessage } from '@cv-assistant/contract/payloads.ts';

import HiddenText from 'src/components/HiddenText';
import MessageTime from 'src/components/MessageTime';
import { USER_MESSAGE_TYPE } from 'src/constants';
import { unescapeHtml } from 'src/utils/unescapeHtml';

import ConversationStart from './ConversationStart';
import * as Styled from './styles';

type QuestionProps = {
  message: { content: HistoryUserMessage; date: Date };
  /** Whether a message that starts a conversation shows its date, as a line between two conversations. */
  showConversationStart: boolean;
  /** The id of the title, for the exchange to take its name. */
  titleId: string;
};

function getTitle({ content, type }: HistoryUserMessage, t: TFunction): string {
  switch (type) {
    case undefined:
    case USER_MESSAGE_TYPE.DEFAULT:
    case USER_MESSAGE_TYPE.INITIATE:
      return unescapeHtml(content?.text ?? '');
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL:
      return t('userMessage:cancel_simple_contact');
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND:
      return t('userMessage:send_simple_contact');
  }
}

/** What the visitor wrote, as the title of its answer: their text as they typed it, never as Markdown. */
function Question({ message: { content, date }, showConversationStart, titleId }: QuestionProps) {
  const { i18n, t } = useTranslation();
  const [isTapped, setIsTapped] = useState(false);

  if (content.type === USER_MESSAGE_TYPE.INITIATE) return showConversationStart && <ConversationStart date={date} />;

  const title = getTitle(content, t);
  if (!title) return null;
  const { body = '', email, name } = content.content ?? {};
  return (
    <Styled.Question>
      <Styled.Title
        $isTapped={isTapped}
        id={titleId}
        onClick={() => {
          setIsTapped(!isTapped);
        }}
      >
        {/* in the language of the page, which can differ from the one of the question */}
        <HiddenText lang={i18n.language}>{t('speaker_visitor')} </HiddenText>
        <span>{title}</span>
        <Styled.Time aria-hidden="true">
          <MessageTime date={date} />
        </Styled.Time>
      </Styled.Title>
      {content.type === USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND && (
        <Styled.Sent>
          <p>{unescapeHtml([name, email].filter(Boolean).join(', '))}</p>
          <Styled.SentText>{unescapeHtml(body)}</Styled.SentText>
        </Styled.Sent>
      )}
    </Styled.Question>
  );
}

export default Question;
