import PropTypes from 'prop-types';
import { forwardRef } from 'react';
import { useRecoilValue } from 'recoil';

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

const ChatMessagesList = forwardRef(({ formHeight = 0 }, ref) => {
  const messages = useRecoilValue(messageStateWithContent);

  return (
    <ScrollContainer id="message-list" ref={ref}>
      <MessagesContainer id="messages-container">
        <ButtonsLanguage />
        {messages.map(
          (message) =>
            ({
              [RESPONSE_TYPE.EVENT]: <MessageEvent date={message.date} event={message.content} key={message.id} />,
              [RESPONSE_TYPE.FILE]: (
                <MessageFile data={message.content} date={message.date} isOwn={message.isOwn} key={message.id} />
              ),
              [RESPONSE_TYPE.IMAGE]: (
                <MessageImage data={message.content} date={message.date} isOwn={message.isOwn} key={message.id} />
              ),
              [RESPONSE_TYPE.LLM_RESPONSE]: (
                <MessageAI
                  date={message.date}
                  isOwn={message.isOwn}
                  isVerified={message.content?.isVerified}
                  key={message.id}
                  text={message.content?.text}
                />
              ),
              [RESPONSE_TYPE.SKILLS]: <Skills date={message.date} key={message.id} skillsData={message.content} />,
              [RESPONSE_TYPE.TEXT_RESPONSE]: (
                <MessageBubble date={message.date} isOwn={message.isOwn} key={message.id} text={message.content} />
              ),
              [RESPONSE_TYPE.TEXT_WITH_IMAGE]: (
                <MessageWithImage
                  date={message.date}
                  isOwn={message.isOwn}
                  key={message.id}
                  picture={message.content?.picture}
                  pictureAlt={message.content?.pictureAlt}
                  text={message.content?.text}
                />
              ),
              [RESPONSE_TYPE.TIMELINE]: (
                <Timeline date={message.date} key={message.id} timelineData={message.content} />
              ),
              [RESPONSE_TYPE.USER_MESSAGE]: (
                <MessageUser data={message.content} date={message.date} isOwn={message.isOwn} key={message.id} />
              ),
            })[message.type],
        )}
        <ChatLoader />
        <FormSpacer height={formHeight} />
      </MessagesContainer>
    </ScrollContainer>
  );
});

ChatMessagesList.propTypes = {
  formHeight: PropTypes.number,
};

export default ChatMessagesList;
