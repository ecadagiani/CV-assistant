import { useAtomValue } from 'jotai';
import { useRef } from 'react';

import { useConversationScroll } from 'src/chat/scroll/useConversationScroll';
import Announcer from 'src/features/announcer/Announcer';
import Composer from 'src/features/composer/Composer';
import SuggestedReplies from 'src/features/composer/SuggestedReplies';
import Conversation from 'src/features/conversation/Conversation';
import LatestAnswerButton from 'src/features/conversation/LatestAnswerButton';
import Head from 'src/features/head/Head';
import Notices from 'src/features/notices/Notices';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { isArrivalState } from 'src/store/arrival';
import { currentExchangeState, hasTallAnswer } from 'src/store/exchanges';
import { MEDIA } from 'src/styles/breakpoints';

import TopBar from '../TopBar';
import ChatProviders from './ChatProviders';
import * as Styled from './styles';

/** What the visitor is reading that the head must make room for. */
function readingOf(isAnswerTall: boolean, isFarAbove: boolean): 'farAbove' | 'tallAnswer' | undefined {
  if (isAnswerTall) return 'tallAnswer';
  return isFarAbove ? 'farAbove' : undefined;
}

function ChatPage() {
  const pageRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const headSlotRef = useRef<HTMLDivElement>(null);
  const welcomeHeadSlotRef = useRef<HTMLDivElement>(null);
  const { hasUnseenAnswer, isFarAbove, needsLatestAnswerButton, scroll } = useConversationScroll();
  const { attachCurrentExchange, attachList, listRef, showCurrentExchange } = scroll;
  const isArrival = useAtomValue(isArrivalState);
  const isStacked = useMediaQuery(MEDIA.stacked);
  const currentExchange = useAtomValue(currentExchangeState);
  const reading = readingOf(hasTallAnswer(currentExchange), isFarAbove);

  return (
    <ChatProviders scroll={scroll}>
      {/* the id is for the browser tests alone: the page never scrolls, the list of its messages does */}
      <Styled.Page data-arrival={isArrival || undefined} data-reading={reading} id="chat-container" ref={pageRef}>
        <Head
          footerRef={footerRef}
          isReading={reading !== undefined}
          listRef={listRef}
          pageRef={pageRef}
          slotRef={isArrival && isStacked ? welcomeHeadSlotRef : headSlotRef}
        />
        <Styled.Column>
          <TopBar />
          <Styled.ConversationArea>
            <Styled.HeadSlot aria-hidden="true" ref={headSlotRef} />
            <Conversation
              currentExchangeRef={attachCurrentExchange}
              ref={attachList}
              welcomeSlotRef={welcomeHeadSlotRef}
            />
          </Styled.ConversationArea>
          <Styled.Footer ref={footerRef}>
            {needsLatestAnswerButton && (
              <LatestAnswerButton hasUnseenAnswer={hasUnseenAnswer} onPress={showCurrentExchange} />
            )}
            <Notices />
            <SuggestedReplies />
            <Composer />
          </Styled.Footer>
        </Styled.Column>
        <Announcer />
      </Styled.Page>
    </ChatProviders>
  );
}

export default ChatPage;
