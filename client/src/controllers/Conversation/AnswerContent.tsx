import { useAtomValue } from 'jotai';

import type { AnswerMessage } from 'src/store/exchanges';

import AnswerError from 'src/components/AnswerError';
import AnswerFile from 'src/components/AnswerFile';
import AnswerImage from 'src/components/AnswerImage';
import AnswerText from 'src/components/AnswerText';
import { RESPONSE_TYPE, UNREADABLE } from 'src/constants';
import { streamingMessageIdState } from 'src/store/chat';

import type { Layouts } from './useLayouts';

type AnswerContentProps = {
  /** The answer comes after the greeting, which says the most. */
  isNote: boolean;
  layouts: Layouts;
  message: AnswerMessage;
};

/** An answer, by its type. */
function AnswerContent({ isNote, layouts, message }: AnswerContentProps) {
  const isBeingWritten = useAtomValue(streamingMessageIdState) === message.id;

  switch (message.type) {
    case RESPONSE_TYPE.EVENT:
      return <layouts.Event event={message.content} />;
    case RESPONSE_TYPE.FILE:
      return <AnswerFile file={message.content} />;
    case RESPONSE_TYPE.IMAGE:
      return <AnswerImage image={message.content} />;
    case RESPONSE_TYPE.LLM_RESPONSE: {
      const { isVerified, text } = message.content;
      return <AnswerText aiOrigin={{ date: message.date, isVerified }} isBeingWritten={isBeingWritten} text={text} />;
    }
    case RESPONSE_TYPE.SKILLS:
      return <layouts.Skills categories={message.content} />;
    case RESPONSE_TYPE.TEXT_RESPONSE:
      return <AnswerText isNote={isNote} text={message.content} />;
    case RESPONSE_TYPE.TEXT_WITH_IMAGE: {
      const { picture, pictureAlt, text } = message.content;
      return (
        <>
          <AnswerText text={text} />
          <AnswerImage image={{ alt: pictureAlt, src: picture }} />
        </>
      );
    }
    case RESPONSE_TYPE.TIMELINE:
      return <layouts.Timeline content={message.content} />;
    case UNREADABLE:
      return <AnswerError />;
  }
}

export default AnswerContent;
