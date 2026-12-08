import { useAtomValue } from 'jotai';
import { forwardRef } from 'react';

import type { ChatMessage } from 'src/store/messages';

import MessageBubble from 'src/components/MessageBubble';
import MessageWithImage from 'src/components/MessageBubbleWithImage';
import MessageImage from 'src/components/MessageImage';
import Skills from 'src/components/MessageSkills';
import Timeline from 'src/components/MessageTimeline';
import { RESPONSE_TYPE } from 'src/constants';
import { messageStateWithContent } from 'src/store/messages';

import ButtonsLanguage from '../../components/ButtonsLanguage';
import ChatLoader from '../../components/ChatLoader';
import MessageAI from '../../components/MessageAI';
import MessageEvent from '../../components/MessageEvent';
import MessageFile from '../../components/MessageFile';
import MessageUser from '../../components/MessageUser';
import FormSpacer from './FormSpacer';
import { MessagesContainer, ScrollContainer } from './styles';

function renderMessage(message: ChatMessage) {
  switch (message.type) {
    case RESPONSE_TYPE.EVENT:
      return <MessageEvent event={message.content} key={message.id} />;
    case RESPONSE_TYPE.FILE:
      return <MessageFile data={message.content} date={message.date} isOwn={message.isOwn} key={message.id} />;
    case RESPONSE_TYPE.IMAGE:
      return <MessageImage data={message.content} date={message.date} isOwn={message.isOwn} key={message.id} />;
    case RESPONSE_TYPE.LLM_RESPONSE:
      return (
        <MessageAI
          date={message.date}
          isVerified={message.content.isVerified}
          key={message.id}
          text={message.content.text}
        />
      );
    case RESPONSE_TYPE.RESTART:
      return undefined;
    case RESPONSE_TYPE.SKILLS:
      return <Skills key={message.id} skillsData={message.content} />;
    case RESPONSE_TYPE.TEXT_RESPONSE:
      return <MessageBubble date={message.date} isOwn={message.isOwn} key={message.id} text={message.content} />;
    case RESPONSE_TYPE.TEXT_WITH_IMAGE:
      return (
        <MessageWithImage
          date={message.date}
          isOwn={message.isOwn}
          key={message.id}
          picture={message.content.picture}
          pictureAlt={message.content.pictureAlt}
          text={message.content.text}
        />
      );
    case RESPONSE_TYPE.TIMELINE:
      return <Timeline key={message.id} timelineData={message.content} />;
    case RESPONSE_TYPE.USER_MESSAGE:
      return <MessageUser data={message.content} date={message.date} isOwn={message.isOwn} key={message.id} />;
  }
}

const ChatMessagesList = forwardRef<HTMLDivElement, { formHeight?: number | undefined }>(({ formHeight = 0 }, ref) => {
  const messages = useAtomValue(messageStateWithContent);

  return (
    <ScrollContainer id="message-list" ref={ref}>
      <MessagesContainer id="messages-container">
        <ButtonsLanguage />
        {messages.map(renderMessage)}
        <ChatLoader />
        <FormSpacer height={formHeight} />
      </MessagesContainer>
    </ScrollContainer>
  );
});

export default ChatMessagesList;
