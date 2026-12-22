import type { Ref } from 'react';

import { useAtomValue } from 'jotai';

import type { ChatMessage } from 'src/store/messages';

import useIntentLink from 'src/chat/useIntentLink';
import ErrorBoundary from 'src/components/ErrorBoundary';
import MessageBubble from 'src/components/MessageBubble';
import MessageWithImage from 'src/components/MessageBubbleWithImage';
import MessageError from 'src/components/MessageError';
import MessageImage from 'src/components/MessageImage';
import Skills from 'src/components/MessageSkills';
import Timeline from 'src/components/MessageTimeline';
import { IntentLinkContext } from 'src/components/TextChat/intentLinkContext';
import { RESPONSE_TYPE } from 'src/constants';
import ChatLoader from 'src/controllers/ChatLoader';
import { showAllConversationsState } from 'src/store/chat';
import { messageStateWithContent } from 'src/store/messages';

import ButtonsLanguage from '../../components/ButtonsLanguage';
import MessageAI from '../../components/MessageAI';
import MessageEvent from '../../components/MessageEvent';
import MessageFile from '../../components/MessageFile';
import MessageUser from '../../components/MessageUser';
import FormSpacer from './FormSpacer';
import { MessagesContainer, ScrollContainer } from './styles';

function renderMessage(message: ChatMessage, showConversationStart: boolean) {
  switch (message.type) {
    case RESPONSE_TYPE.EVENT:
      return <MessageEvent event={message.content} />;
    case RESPONSE_TYPE.FILE:
      return <MessageFile data={message.content} date={message.date} isOwn={message.isOwn} />;
    case RESPONSE_TYPE.IMAGE:
      return <MessageImage data={message.content} date={message.date} isOwn={message.isOwn} />;
    case RESPONSE_TYPE.LLM_RESPONSE:
      return <MessageAI date={message.date} isVerified={message.content.isVerified} text={message.content.text} />;
    case RESPONSE_TYPE.RESTART:
      return undefined;
    case RESPONSE_TYPE.SKILLS:
      return <Skills skillsData={message.content} />;
    case RESPONSE_TYPE.TEXT_RESPONSE:
      return <MessageBubble date={message.date} isOwn={message.isOwn} text={message.content} />;
    case RESPONSE_TYPE.TEXT_WITH_IMAGE:
      return (
        <MessageWithImage
          date={message.date}
          isOwn={message.isOwn}
          picture={message.content.picture}
          pictureAlt={message.content.pictureAlt}
          text={message.content.text}
        />
      );
    case RESPONSE_TYPE.TIMELINE:
      return <Timeline timelineData={message.content} />;
    case RESPONSE_TYPE.USER_MESSAGE:
      return (
        <MessageUser
          data={message.content}
          date={message.date}
          isOwn={message.isOwn}
          showConversationStart={showConversationStart}
        />
      );
  }
}

function ChatMessagesList({ formHeight = 0, ref }: { formHeight?: number | undefined; ref?: Ref<HTMLDivElement> }) {
  const messages = useAtomValue(messageStateWithContent);
  const showAllConversations = useAtomValue(showAllConversationsState);
  const onIntentLink = useIntentLink();

  return (
    <ScrollContainer id="message-list" ref={ref}>
      <MessagesContainer id="messages-container">
        <ButtonsLanguage />
        <IntentLinkContext value={onIntentLink}>
          {/* One boundary per message: the others stay when it fails. Each chunk makes a new message object, so the
              message is tried again. The last chunk repeats the text, and it counts: the complete message changes
              nothing when it equals the one shown (addMessageState). */}
          {messages.map((message) => (
            <ErrorBoundary fallback={<MessageError isOwn={message.isOwn} />} key={message.id} resetKey={message}>
              {renderMessage(message, showAllConversations)}
            </ErrorBoundary>
          ))}
        </IntentLinkContext>
        <ChatLoader />
        <FormSpacer height={formHeight} />
      </MessagesContainer>
    </ScrollContainer>
  );
}

export default ChatMessagesList;
