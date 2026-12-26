import type { Ref } from 'react';

import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import { useScrollBox } from 'src/hooks/useScrollBox';
import { isArrivalState } from 'src/store/arrival';
import { isOpeningState } from 'src/store/connection';
import { exchangesState, isConversationStart } from 'src/store/exchanges';
import { showAllConversationsState } from 'src/store/urlFlags';
import { IntentLinkContext } from 'src/ui/Markdown/intentLinkContext';
import Waiting from 'src/ui/Waiting';

import ExchangeItem from './ExchangeItem';
import * as Styled from './styles';
import { useIntentLink } from './useIntentLink';
import { useTallAnswers } from './useTallAnswers';
import Welcome from './Welcome';

type ConversationProps = {
  currentExchangeRef: Ref<HTMLElement>;
  /** The element that scrolls. */
  ref: Ref<HTMLDivElement>;
  /** Where the head stands, above the welcome. */
  welcomeSlotRef: Ref<HTMLDivElement>;
};

function Conversation({ currentExchangeRef, ref, welcomeSlotRef }: ConversationProps) {
  const { t } = useTranslation();
  const { boxProps, contentRef } = useScrollBox(t('Conversation'), 'region');
  const isArrival = useAtomValue(isArrivalState);
  const isOpening = useAtomValue(isOpeningState);
  const showAllConversations = useAtomValue(showAllConversationsState);
  const exchanges = useAtomValue(exchangesState);
  const currentExchange = exchanges.at(-1);
  const followIntentLink = useIntentLink();
  const tallAnswers = useTallAnswers();

  return (
    // the ids are for the browser tests alone: message-list is what scrolls, messages-container is its content
    <Styled.Scroller id="message-list" ref={ref} {...boxProps}>
      <Styled.Flow $isArrival={isArrival} id="messages-container" ref={contentRef}>
        {isArrival && (
          <>
            <Styled.WelcomeHeadSlot aria-hidden="true" ref={welcomeSlotRef} />
            <Welcome />
          </>
        )}
        {/* a silent log: the Announcer speaks, once an answer is complete */}
        <Styled.Exchanges $isArrival={isArrival} aria-live="off" role="log">
          <IntentLinkContext value={followIntentLink}>
            {exchanges.map((exchange, index) => (
              <ExchangeItem
                exchange={exchange}
                hasStartLine={showAllConversations && index > 0 && isConversationStart(exchange)}
                isCurrent={exchange === currentExchange}
                key={exchange.id}
                ref={exchange === currentExchange ? currentExchangeRef : undefined}
                tallAnswers={tallAnswers}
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
