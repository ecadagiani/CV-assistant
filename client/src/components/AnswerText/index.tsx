import { useTranslation } from 'react-i18next';

import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

import HiddenText from 'src/components/HiddenText';
import Markdown from 'src/components/Markdown';
import { IntentLinkContext } from 'src/components/Markdown/intentLinkContext';

import Origin from './Origin';
import * as Styled from './styles';

type AnswerTextProps = {
  /** The text that the AI writes, and when. Without it, the text was prepared. */
  aiOrigin?: { date: Date; isVerified: boolean } | undefined;
  /** The end of the text is still to come. */
  isBeingWritten?: boolean | undefined;
  /** The text comes second to another one, such as the line on privacy under the greeting. */
  isNote?: boolean | undefined;
  text: LocalizedText;
};

/** A text of the assistant. The one of the AI says so, and its intent links render as plain text. */
function AnswerText({ aiOrigin, isBeingWritten, isNote = false, text }: AnswerTextProps) {
  const { i18n, t } = useTranslation();

  // the server announces an answer of the AI before its first word
  if (typeof text === 'string' && text.trim() === '') return null;

  const markdown = <Markdown isBeingWritten={isBeingWritten} text={text} />;
  return (
    // a text in both languages follows the one of the page, not the one of its question
    <Styled.Answer $isNote={isNote} $isPrepared={!aiOrigin} lang={typeof text === 'string' ? undefined : i18n.language}>
      <HiddenText lang={i18n.language}>{t('speaker_assistant')} </HiddenText>
      {aiOrigin ? <IntentLinkContext value={null}>{markdown}</IntentLinkContext> : markdown}
      {aiOrigin && <Origin {...aiOrigin} />}
    </Styled.Answer>
  );
}

export default AnswerText;
