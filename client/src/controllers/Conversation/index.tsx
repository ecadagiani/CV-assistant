import type { Ref } from 'react';

import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import { useIntentLink } from 'src/chat/useIntentLink';
import AnswerNote from 'src/components/AnswerNote';
import ConversationStart from 'src/components/ConversationStart';
import Exchange from 'src/components/Exchange';
import { IntentLinkContext } from 'src/components/Markdown/intentLinkContext';
import Question from 'src/components/Question';
import Waiting from 'src/components/Waiting';
import Welcome from 'src/components/Welcome';
import { RESUME_NAME, USER_MESSAGE_TYPE } from 'src/constants';
import { useScrollBox } from 'src/hooks/useScrollBox';
import { useLanguage } from 'src/i18n';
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
  /** The place of the head above the welcome. */
  slotRef: Ref<HTMLDivElement>;
};

/** The exchanges of the visitor and the assistant, under the title of the page until the first question. */
function Conversation({ currentExchangeRef, ref, slotRef }: ConversationProps) {
  const { t } = useTranslation();
  const language = useLanguage();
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
  const { boxProps, contentRef } = useScrollBox(t('Conversation'), 'region');

  return (
    // the chat can focus it, also while it has nothing to scroll
    <Styled.Scroller id="message-list" ref={ref} tabIndex={-1} {...boxProps}>
      <Styled.Flow $isArrival={isArrival} id="messages-container" ref={contentRef}>
        {isArrival && (
          <>
            <Styled.WelcomeHeadSlot aria-hidden="true" ref={slotRef} />
            <Welcome
              isOpening={isOpening}
              lines={headline ? localize(headline, language).split('\n') : []}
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
              const hasStartLine = showAllConversations && exchange !== exchanges[0];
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
                        {question.content.type === USER_MESSAGE_TYPE.INITIATE ? (
                          hasStartLine && <ConversationStart date={question.date} />
                        ) : (
                          <Question message={question} titleId={titleId} />
                        )}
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
