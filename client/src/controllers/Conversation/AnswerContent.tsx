import type { AnswerMessage } from 'src/store/exchanges';

import Event from 'src/components/Event';
import MessageAI from 'src/components/MessageAI';
import MessageBubble from 'src/components/MessageBubble';
import MessageWithImage from 'src/components/MessageBubbleWithImage';
import MessageFile from 'src/components/MessageFile';
import MessageImage from 'src/components/MessageImage';
import Skills from 'src/components/Skills';
import Timeline from 'src/components/Timeline';
import { RESPONSE_TYPE } from 'src/constants';

/** An answer, by its type. */
function AnswerContent({ message }: { message: AnswerMessage }) {
  switch (message.type) {
    case RESPONSE_TYPE.EVENT:
      return <Event event={message.content} />;
    case RESPONSE_TYPE.FILE:
      return <MessageFile data={message.content} date={message.date} isOwn={message.isOwn} />;
    case RESPONSE_TYPE.IMAGE:
      return <MessageImage data={message.content} isOwn={message.isOwn} />;
    case RESPONSE_TYPE.LLM_RESPONSE:
      return <MessageAI date={message.date} isVerified={message.content.isVerified} text={message.content.text} />;
    case RESPONSE_TYPE.RESTART:
      return null;
    case RESPONSE_TYPE.SKILLS:
      return <Skills categories={message.content} />;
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
      return <Timeline content={message.content} />;
  }
}

export default AnswerContent;
