import type { Ref } from 'react';

import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import { useIntentLink } from 'src/chat/useIntentLink';
import AnswerNote from 'src/components/AnswerNote';
import Exchange from 'src/components/Exchange';
import { IntentLinkContext } from 'src/components/Markdown/intentLinkContext';
import Question from 'src/components/Question';
import Waiting from 'src/components/Waiting';
import Welcome from 'src/components/Welcome';
import { RESUME_NAME } from 'src/constants';
import { useOverflow } from 'src/hooks/useOverflow';
import { isArrivalState } from 'src/store/arrival';
import { isChatLoaderVisibleState, showAllConversationsState } from 'src/store/chat';
import { isOpeningState } from 'src/store/connection';
import { isAnswerMissingState } from 'src/store/delivery';
import { exchangesState, isAsked } from 'src/store/exchanges';
import { headlineState } from 'src/store/headline';
import { localize } from 'src/utils/localize';

import AnswerContent from './AnswerContent';
import MessageBoundary from './MessageBoundary';
import * as Styled from './styles';
import { useLayouts } from './useLayouts';

type ConversationProps = {
  currentExchangeRef: Ref<HTMLElement>;
  /** The element that scrolls. */
  ref: Ref<HTMLDivElement>;
  /** The room of the head above the welcome. */
  slotRef: Ref<HTMLDivElement>;
};

/** The exchanges of the visitor and the assistant, under the title of the page until the first question. */
function Conversation({ currentExchangeRef, ref, slotRef }: ConversationProps) {
  const { i18n, t } = useTranslation();
  const exchanges = useAtomValue(exchangesState);
  const headline = useAtomValue(headlineState);
  const isArrival = useAtomValue(isArrivalState);
  const isAnswerAwaited = useAtomValue(isChatLoaderVisibleState);
  const isAnswerMissing = useAtomValue(isAnswerMissingState);
  const isOpening = useAtomValue(isOpeningState);
  const showAllConversations = useAtomValue(showAllConversationsState);
  const onIntentLink = useIntentLink();
  const layouts = useLayouts();
  const currentExchange = exchanges.at(-1);
  const [measureOverflow, isScrollable] = useOverflow();
  // the keyboard scrolls what has the focus: without it, Tab goes past a conversation without a link
  const scrollable = isScrollable && ({ 'aria-label': t('Conversation'), role: 'region', tabIndex: 0 } as const);

  return (
    <Styled.Scroller id="message-list" ref={ref} {...scrollable}>
      <Styled.Flow $isArrival={isArrival} id="messages-container" ref={measureOverflow}>
        {isArrival && (
          <>
            <Styled.WelcomeHeadSlot aria-hidden="true" id="welcome-head-slot" ref={slotRef} />
            <Welcome
              isOpening={isOpening}
              lines={headline ? localize(headline, i18n.language).split('\n') : []}
              name={RESUME_NAME}
            />
          </>
        )}
        {/* it can be read as a log, and announces nothing by itself: the Announcer does, once an answer is complete */}
        <Styled.Exchanges $isArrival={isArrival} aria-live="off" role="log">
          <IntentLinkContext value={onIntentLink}>
            {exchanges.map((exchange) => {
              const { answers, id, question } = exchange;
              const hasQuestion = isAsked(exchange);
              const isCurrent = exchange === currentExchange;
              const titleId = `question-${id}`;
              return (
                <Exchange
                  answers={
                    <>
                      {answers.map((answer, index) => (
                        <MessageBoundary key={answer.id} message={answer}>
                          <AnswerContent isNote={!hasQuestion && index > 0} layouts={layouts} message={answer} />
                        </MessageBoundary>
                      ))}
                      {isCurrent && isAnswerAwaited && <Waiting />}
                      {isCurrent && isAnswerMissing && <AnswerNote>{t('No answer')}</AnswerNote>}
                    </>
                  }
                  key={id}
                  lang={question?.content.language}
                  question={
                    question && (
                      <MessageBoundary message={question}>
                        <Question
                          message={question}
                          showConversationStart={showAllConversations && exchange !== exchanges[0]}
                          titleId={titleId}
                        />
                      </MessageBoundary>
                    )
                  }
                  ref={isCurrent ? currentExchangeRef : undefined}
                  titleId={hasQuestion ? titleId : undefined}
                />
              );
            })}
          </IntentLinkContext>
          {!currentExchange && isOpening && (
            <Styled.Opening>
              <Waiting />
            </Styled.Opening>
          )}
        </Styled.Exchanges>
      </Styled.Flow>
    </Styled.Scroller>
  );
}

export default Conversation;
