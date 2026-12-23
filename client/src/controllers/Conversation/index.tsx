import type { ReactNode, Ref } from 'react';

import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import type { ChatMessage } from 'src/store/messages';

import useIntentLink from 'src/chat/useIntentLink';
import ErrorBoundary from 'src/components/ErrorBoundary';
import Exchange from 'src/components/Exchange';
import { IntentLinkContext } from 'src/components/Markdown/intentLinkContext';
import MessageError from 'src/components/MessageError';
import MessageUser from 'src/components/MessageUser';
import Waiting from 'src/components/Waiting';
import Welcome from 'src/components/Welcome';
import { RESUME_NAME } from 'src/constants';
import { useOverflow } from 'src/hooks/useOverflow';
import { isArrivalState } from 'src/store/arrival';
import { isChatLoaderVisibleState, showAllConversationsState } from 'src/store/chat';
import { isOpeningState } from 'src/store/connection';
import { exchangesState } from 'src/store/exchanges';
import { headlineState } from 'src/store/headline';
import { localize } from 'src/utils/localize';

import AnswerContent from './AnswerContent';
import * as Styled from './styles';

type ConversationProps = {
  currentExchangeRef: Ref<HTMLElement>;
  /** The element that scrolls. */
  ref: Ref<HTMLDivElement>;
  /** The room of the head above the welcome. */
  slotRef: Ref<HTMLDivElement>;
};

/**
 * One boundary per message: the others stay when it fails. Each chunk makes a new message object, so the message is
 * tried again. The last chunk repeats the text, and it counts: the complete message changes nothing when it equals the
 * one shown (addMessageState).
 */
const keepOthers = (message: ChatMessage, content: ReactNode) => (
  <ErrorBoundary fallback={<MessageError isOwn={message.isOwn} />} key={message.id} resetKey={message}>
    {content}
  </ErrorBoundary>
);

/** The exchanges of the visitor and the assistant, under the title of the page until the first question. */
function Conversation({ currentExchangeRef, ref, slotRef }: ConversationProps) {
  const { i18n, t } = useTranslation();
  const exchanges = useAtomValue(exchangesState);
  const headline = useAtomValue(headlineState);
  const isArrival = useAtomValue(isArrivalState);
  const isAnswerAwaited = useAtomValue(isChatLoaderVisibleState);
  const isOpening = useAtomValue(isOpeningState);
  const showAllConversations = useAtomValue(showAllConversationsState);
  const onIntentLink = useIntentLink();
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
        <Styled.Exchanges $isArrival={isArrival}>
          <IntentLinkContext value={onIntentLink}>
            {exchanges.map((exchange) => (
              <Exchange
                answers={
                  <>
                    {exchange.answers.map((answer) => keepOthers(answer, <AnswerContent message={answer} />))}
                    {exchange === currentExchange && isAnswerAwaited && <Waiting />}
                  </>
                }
                key={exchange.id}
                question={
                  exchange.question &&
                  keepOthers(
                    exchange.question,
                    <MessageUser
                      data={exchange.question.content}
                      date={exchange.question.date}
                      isOwn={exchange.question.isOwn}
                      showConversationStart={showAllConversations}
                    />,
                  )
                }
                ref={exchange === currentExchange ? currentExchangeRef : undefined}
              />
            ))}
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
