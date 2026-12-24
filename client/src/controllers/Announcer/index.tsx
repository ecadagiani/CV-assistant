import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import ErrorBoundary from 'src/components/ErrorBoundary';
import HiddenText from 'src/components/HiddenText';
import { RESPONSE_TYPE } from 'src/constants';
import { isChatLoaderVisibleState, streamingMessageIdState } from 'src/store/chat';
import { isAnswerMissingState } from 'src/store/delivery';
import { currentExchangeState } from 'src/store/exchanges';

import Announcement from './Announcement';
import LongWait from './LongWait';
import { newAnswers } from './newAnswers';

/**
 * Says what comes to a visitor who does not see the page. Apart from the conversation: a text that grows there several
 * times a second would never let a screen reader end a sentence. Only what is added here is said, so each answer is
 * said once.
 */
function Announcer() {
  const { t } = useTranslation();
  const answers = newAnswers(useAtomValue(currentExchangeState), useAtomValue(streamingMessageIdState));
  const isAnswerAwaited = useAtomValue(isChatLoaderVisibleState);
  const isAnswerMissing = useAtomValue(isAnswerMissingState);

  return (
    <HiddenText aria-live="polite" aria-relevant="additions" as="div">
      {answers.map((answer) => (
        // one that fails says nothing, and the conversation shows a sentence in its place
        <ErrorBoundary fallback={null} key={answer.id} resetKey={answer}>
          {/* After a silence of the server, a text still being written is announced as if it were complete. When its end
              comes, the new key mounts a new paragraph, because a screen reader is told of additions only. */}
          <p key={answer.type === RESPONSE_TYPE.LLM_RESPONSE ? answer.content.text : undefined}>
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
