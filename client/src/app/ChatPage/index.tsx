import { useAtomValue } from 'jotai';
import { useRef } from 'react';

import ChatConnection from 'src/chat/connection/ChatConnection';
import { ChatInputFocusContext, useInputFocusOwner } from 'src/chat/inputFocus';
import { ChatScrollContext } from 'src/chat/scroll/scroll';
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
import * as Styled from './styles';

function ChatPage() {
  const pageRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const welcomeSlotRef = useRef<HTMLDivElement>(null);

  const { chatScroll, currentExchangeRef, goToLastAnswer, hasUnseenAnswer, isFarAbove, messageListRef, needsWayDown } =
    useConversationScroll();
  const chatInputFocusContextValue = useInputFocusOwner();

  const isArrival = useAtomValue(isArrivalState);
  const isStacked = useMediaQuery(MEDIA.stacked);
  // the head makes way for a layout, and for a visitor who reads far above the last answer
  const hasLayout = hasLayoutAnswer(useAtomValue(currentExchangeState));
  const reading = hasLayout ? 'layout' : isFarAbove ? 'farAbove' : undefined;

  return (
    <ChatConnection>
      <ChatScrollContext value={chatScroll}>
        <ChatInputFocusContext value={chatInputFocusContextValue}>
          <Styled.Page data-arrival={isArrival || undefined} data-reading={reading} id="chat-container" ref={pageRef}>
            <Head
              footerRef={footerRef}
              isReading={reading !== undefined}
              listRef={messageListRef}
              pageRef={pageRef}
              slotRef={isArrival && isStacked ? welcomeSlotRef : slotRef}
            />
            <Styled.Column>
              <TopBar />
              <Styled.ConversationArea>
                <Styled.HeadSlot aria-hidden="true" ref={slotRef} />
                <Conversation
                  currentExchangeRef={currentExchangeRef}
                  ref={messageListRef}
                  welcomeSlotRef={welcomeSlotRef}
                />
              </Styled.ConversationArea>
              <Styled.Footer ref={footerRef}>
                {needsWayDown && <WayDown hasUnseenAnswer={hasUnseenAnswer} onPress={goToLastAnswer} />}
                <Notices />
                <Replies />
                <Composer />
              </Styled.Footer>
            </Styled.Column>
            <Announcer />
          </Styled.Page>
        </ChatInputFocusContext>
      </ChatScrollContext>
    </ChatConnection>
  );
}

export default ChatPage;
