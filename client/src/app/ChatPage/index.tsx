import { useAtomValue } from 'jotai';
import { useRef } from 'react';

import TopBar from 'src/app/TopBar';
import ChatConnection from 'src/chat/connection/ChatConnection';
import { ChatInputFocusContext, useCreateContextChatInputFocus } from 'src/chat/inputFocus';
import { ScrollChatContext } from 'src/chat/scroll/scroll';
import { useConversationScroll } from 'src/chat/scroll/useConversationScroll';
import Announcer from 'src/features/announcer/Announcer';
import ChatForm from 'src/features/composer/Composer';
import Replies from 'src/features/composer/Replies';
import Conversation from 'src/features/conversation/Conversation';
import WayDown from 'src/features/conversation/WayDown';
import Head from 'src/features/head/Head';
import Notices from 'src/features/notices/Notices';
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

  const { chatScroll, currentExchangeRef, goToLastAnswer, hasUnseenAnswer, isFarAbove, messageListRef, needsWayDown } =
    useConversationScroll();
  const chatInputFocusContextValue = useCreateContextChatInputFocus();

  const isArrival = useAtomValue(isArrivalState);
  const isStacked = useMediaQuery(MEDIA.stacked);
  // the head makes way for a layout, and for a visitor who reads far above the last answer
  const hasLayout = hasLayoutAnswer(useAtomValue(currentExchangeState));
  const reading = hasLayout ? 'layout' : isFarAbove ? 'farAbove' : undefined;

  return (
    <ChatConnection>
      <ScrollChatContext value={chatScroll}>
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
