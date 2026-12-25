import type { TFunction } from 'i18next';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { HistoryUserMessage } from '@cv-assistant/contract/payloads.ts';

import { USER_MESSAGE_TYPE } from 'src/constants';
import HiddenText from 'src/ui/HiddenText';
import MessageTime from 'src/ui/MessageTime';
import { unescapeHtml } from 'src/utils/unescapeHtml';

import SentContact from './SentContact';
import * as Styled from './styles';

type QuestionProps = {
  message: { content: HistoryUserMessage; date: Date };
  /** The exchange takes its name from this title. */
  titleId: string;
};

function getTitle({ content, type }: HistoryUserMessage, t: TFunction): string {
  switch (type) {
    case undefined:
    case USER_MESSAGE_TYPE.DEFAULT:
      return unescapeHtml(content?.text ?? '');
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL:
      return t('Cancel the message to Eden');
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND:
      return t('Message to Eden');
    case USER_MESSAGE_TYPE.INITIATE:
      return ''; // the visitor has only opened the conversation
  }
}

/** What the visitor sent, as the title of its answer: their text as they typed it, never as Markdown. */
function Question({ message: { content, date }, titleId }: QuestionProps) {
  const { i18n, t } = useTranslation();
  const [isTapped, setIsTapped] = useState(false);
  const title = getTitle(content, t);

  if (!title) return null;

  return (
    <Styled.Question>
      <Styled.Title
        $isTapped={isTapped}
        id={titleId}
        onClick={() => {
          setIsTapped(!isTapped);
        }}
      >
        {/* in the language of the page: the question can have another one */}
        <HiddenText lang={i18n.language}>{t('speaker_visitor')} </HiddenText>
        <span>{title}</span>
        <Styled.Time aria-hidden="true">
          <MessageTime date={date} />
        </Styled.Time>
      </Styled.Title>
      {content.type === USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND && <SentContact {...content.content} />}
    </Styled.Question>
  );
}

export default Question;
