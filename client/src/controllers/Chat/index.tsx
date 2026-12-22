import { ChatInputFocusContext, useCreateContextChatInputFocus } from 'src/chat/inputFocus';
import { ScrollChatContext, useCreateContextChatScroll } from 'src/chat/scroll';
import SocketProvider from 'src/chat/socket/SocketProvider';
import ChatButtonsList from 'src/controllers/ChatButtonsList';
import ChatDisconnectWarning from 'src/controllers/ChatDisconnectWarning';
import ChatForm from 'src/controllers/ChatForm';
import ChatMessagesList from 'src/controllers/ChatMessagesList';
import { useComponentHeight } from 'src/hooks/useComponentSize';

import { BottomContainer, ChatContainer } from './styles';

function Chat() {
  const [bottomContainerRef, bottomHeight] = useComponentHeight();
  const { messageListRef, scrollChatContextValue } = useCreateContextChatScroll(bottomHeight);
  const chatInputFocusContextValue = useCreateContextChatInputFocus();
  return (
    <SocketProvider>
      <ScrollChatContext value={scrollChatContextValue}>
        <ChatInputFocusContext value={chatInputFocusContextValue}>
          <ChatContainer id="chat-container">
            <ChatMessagesList formHeight={bottomHeight} ref={messageListRef} />
            <BottomContainer ref={bottomContainerRef}>
              <ChatDisconnectWarning />
              <ChatButtonsList />
              <ChatForm />
            </BottomContainer>
          </ChatContainer>
        </ChatInputFocusContext>
      </ScrollChatContext>
    </SocketProvider>
  );
}

export default Chat;
