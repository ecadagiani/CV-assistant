import { useAtomValue } from 'jotai';
import { useRef } from 'react';

import { useConversationScroll } from 'src/chat/scroll/useConversationScroll';
import Announcer from 'src/features/announcer/Announcer';
import Composer from 'src/features/composer/Composer';
import Replies from 'src/features/composer/Replies';
import Conversation from 'src/features/conversation/Conversation';
import WayDown from 'src/features/conversation/WayDown';
import Head from 'src/features/head/Head';
import Notices from 'src/features/notices/Notices';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { isArrivalState } from 'src/store/arrival';
import { currentExchangeState, hasLayoutAnswer } from 'src/store/exchanges';
import { MEDIA } from 'src/styles/breakpoints';

import TopBar from '../TopBar';
import ChatProviders from './ChatProviders';
import * as Styled from './styles';

/** What the visitor is reading that the head must make room for. */
function readingOf(hasLayout: boolean, isFarAbove: boolean): 'farAbove' | 'layout' | undefined {
  if (hasLayout) return 'layout';
  return isFarAbove ? 'farAbove' : undefined;
}

function ChatPage() {
  const pageRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const headSlotRef = useRef<HTMLDivElement>(null);
  const welcomeHeadSlotRef = useRef<HTMLDivElement>(null);
  const { hasUnseenAnswer, isFarAbove, needsWayDown, scroll } = useConversationScroll();
  const { attachCurrentExchange, attachList, listRef, showCurrentExchange } = scroll;
  const isArrival = useAtomValue(isArrivalState);
  const isStacked = useMediaQuery(MEDIA.stacked);
  const hasLayout = hasLayoutAnswer(useAtomValue(currentExchangeState));
  const reading = readingOf(hasLayout, isFarAbove);

  return (
    <ChatProviders scroll={scroll}>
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
            {needsWayDown && <WayDown hasUnseenAnswer={hasUnseenAnswer} onPress={showCurrentExchange} />}
            <Notices />
            <Replies />
            <Composer />
          </Styled.Footer>
        </Styled.Column>
        <Announcer />
      </Styled.Page>
    </ChatProviders>
  );
}

export default ChatPage;
