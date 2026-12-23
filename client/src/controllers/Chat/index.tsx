import { useAtomValue } from 'jotai';
import { useRef } from 'react';

import { useConversationEnd } from 'src/chat/conversationEnd';
import { ChatInputFocusContext, useCreateContextChatInputFocus } from 'src/chat/inputFocus';
import { ScrollChatContext, useCreateContextChatScroll } from 'src/chat/scroll';
import ChatConnection from 'src/chat/socket/ChatConnection';
import ChatForm from 'src/controllers/ChatForm';
import Conversation from 'src/controllers/Conversation';
import Head from 'src/controllers/Head';
import Notices from 'src/controllers/Notices';
import Replies from 'src/controllers/Replies';
import TopBar from 'src/controllers/TopBar';
import WayDown from 'src/controllers/WayDown';
import { useComponentHeight } from 'src/hooks/useComponentSize';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { isArrivalState } from 'src/store/arrival';
import { currentExchangeState, isLongExchange } from 'src/store/exchanges';
import { MEDIA } from 'src/styles/breakpoints';

import * as Styled from './styles';

function Chat() {
  const pageRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const welcomeSlotRef = useRef<HTMLDivElement>(null);

  const [measureHeight, listHeight] = useComponentHeight();
  const { currentExchangeRef, isFollowingRef, messageListRef, scrollChatContextValue } =
    useCreateContextChatScroll(listHeight);
  const { forgetDeparture, hasLeftEnd, hasUnseenAnswer, needsWayDown } = useConversationEnd(
    messageListRef,
    currentExchangeRef,
    isFollowingRef,
  );
  const chatInputFocusContextValue = useCreateContextChatInputFocus();

  const isArrival = useAtomValue(isArrivalState);
  const isStacked = useMediaQuery(MEDIA.stacked);
  // the head makes room for a layout, and for a visitor who reads far above the last answer
  const hasLayout = isLongExchange(useAtomValue(currentExchangeState));
  const isReading = hasLayout || hasLeftEnd;

  const goToLastAnswer = () => {
    forgetDeparture();
    scrollChatContextValue();
  };

  const listRef = (list: HTMLDivElement | null) => {
    messageListRef.current = list;
    return measureHeight(list);
  };

  return (
    <ChatConnection>
      <ScrollChatContext value={scrollChatContextValue}>
        <ChatInputFocusContext value={chatInputFocusContextValue}>
          <Styled.Page
            data-arrival={isArrival || undefined}
            data-reading={isReading ? (hasLayout ? 'layout' : 'above') : undefined}
            id="chat-container"
            ref={pageRef}
          >
            <Head
              footerRef={footerRef}
              isReading={isReading}
              listRef={messageListRef}
              pageRef={pageRef}
              slotRef={isArrival && isStacked ? welcomeSlotRef : slotRef}
            />
            <Styled.Column>
              <TopBar />
              <Styled.ConversationArea>
                <Styled.HeadSlot aria-hidden="true" id="head-slot" ref={slotRef} />
                <Conversation currentExchangeRef={currentExchangeRef} ref={listRef} slotRef={welcomeSlotRef} />
              </Styled.ConversationArea>
              <Styled.Footer ref={footerRef}>
                {needsWayDown && <WayDown hasUnseenAnswer={hasUnseenAnswer} onPress={goToLastAnswer} />}
                <Notices />
                <Replies />
                <ChatForm />
              </Styled.Footer>
            </Styled.Column>
          </Styled.Page>
        </ChatInputFocusContext>
      </ScrollChatContext>
    </ChatConnection>
  );
}

export default Chat;
