import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import type { AnswerMessage } from 'src/store/exchanges';

import { RESPONSE_TYPE } from 'src/constants';
import { isWaitingVisibleState, streamingMessageIdState } from 'src/store/answer';
import { isAnswerMissingState } from 'src/store/delivery';
import { currentExchangeState } from 'src/store/exchanges';
import ErrorBoundary from 'src/ui/ErrorBoundary';
import HiddenText from 'src/ui/HiddenText';

import Announcement from './Announcement';
import { getAnswersToAnnounce } from './answersToAnnounce';
import LongWait from './LongWait';

/**
 * When the server falls silent, a text can be announced before its end. The whole text then comes as another paragraph:
 * a screen reader announces what is added to the page, not what changes in it.
 */
const getAnnouncementKey = (answer: AnswerMessage): string =>
  answer.type === RESPONSE_TYPE.LLM_RESPONSE ? `${answer.id} ${answer.content.text}` : answer.id;

/**
 * Announces the answers to a screen reader, each one once it is complete. The conversation cannot do it: a text grows
 * there several times a second, and the screen reader would never finish a sentence.
 */
function Announcer() {
  const { t } = useTranslation();
  const answers = getAnswersToAnnounce(useAtomValue(currentExchangeState), useAtomValue(streamingMessageIdState));
  const isAnswerAwaited = useAtomValue(isWaitingVisibleState);
  const isAnswerMissing = useAtomValue(isAnswerMissingState);

  return (
    <HiddenText aria-live="polite" aria-relevant="additions" as="div">
      {answers.map((answer) => (
        // an answer that fails to render says nothing: the conversation shows a sentence in its place
        <ErrorBoundary fallback={null} key={getAnnouncementKey(answer)}>
          <p>
            <Announcement answer={answer} />
          </p>
        </ErrorBoundary>
      ))}
      {isAnswerAwaited && <LongWait />}
      {isAnswerMissing && <p>{t('No answer')}</p>}
    </HiddenText>
  );
}

export default Announcer;
