import { useAtomValue } from 'jotai';
import { useRef } from 'react';

import { ChatInputFocusContext, useCreateContextChatInputFocus } from 'src/chat/inputFocus';
import { ScrollChatContext, useCreateContextChatScroll } from 'src/chat/scroll';
import ChatConnection from 'src/chat/socket/ChatConnection';
import { useConversationEnd } from 'src/chat/useConversationEnd';
import Announcer from 'src/controllers/Announcer';
import ChatForm from 'src/controllers/ChatForm';
import Conversation from 'src/controllers/Conversation';
import Head from 'src/controllers/Head';
import Notices from 'src/controllers/Notices';
import Replies from 'src/controllers/Replies';
import TopBar from 'src/controllers/TopBar';
import WayDown from 'src/controllers/WayDown';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { isArrivalState } from 'src/store/arrival';
import { currentExchangeState, hasLayoutAnswer } from 'src/store/exchanges';
import { MEDIA } from 'src/styles/breakpoints';

import * as Styled from './styles';

function Chat() {
  const pageRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const welcomeSlotRef = useRef<HTMLDivElement>(null);

  const { chatScroll, currentExchangeRef, messageListRef, modeRef } = useCreateContextChatScroll();
  const { forgetDeparture, hasLeftEnd, hasUnseenAnswer, needsWayDown } = useConversationEnd({
    currentExchangeRef,
    listRef: messageListRef,
    modeRef,
  });
  const chatInputFocusContextValue = useCreateContextChatInputFocus();

  const isArrival = useAtomValue(isArrivalState);
  const isStacked = useMediaQuery(MEDIA.stacked);
  // the head makes room for a layout, and for a visitor who reads far above the last answer
  const hasLayout = hasLayoutAnswer(useAtomValue(currentExchangeState));
  const isReading = hasLayout || hasLeftEnd;
  const reading = hasLayout ? 'layout' : 'above';

  const goToLastAnswer = () => {
    forgetDeparture();
    chatScroll.showCurrentExchange();
  };

  return (
    <ChatConnection>
      <ScrollChatContext value={chatScroll}>
        <ChatInputFocusContext value={chatInputFocusContextValue}>
          <Styled.Page
            data-arrival={isArrival || undefined}
            data-reading={isReading ? reading : undefined}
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
                <Conversation currentExchangeRef={currentExchangeRef} ref={messageListRef} slotRef={welcomeSlotRef} />
              </Styled.ConversationArea>
              <Styled.Footer ref={footerRef}>
                {needsWayDown && <WayDown hasUnseenAnswer={hasUnseenAnswer} onPress={goToLastAnswer} />}
                <Notices />
                <Replies />
                <ChatForm />
              </Styled.Footer>
            </Styled.Column>
            <Announcer />
          </Styled.Page>
        </ChatInputFocusContext>
      </ScrollChatContext>
    </ChatConnection>
  );
}

export default Chat;
