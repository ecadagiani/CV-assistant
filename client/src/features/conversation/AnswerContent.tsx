import { useAtomValue } from 'jotai';

import type { AnswerMessage } from 'src/store/exchanges';

import AnswerError from 'src/answers/AnswerError';
import AnswerFile from 'src/answers/AnswerFile';
import AnswerImage from 'src/answers/AnswerImage';
import AnswerText from 'src/answers/AnswerText';
import { RESPONSE_TYPE, UNREADABLE } from 'src/constants';
import { streamingMessageIdState } from 'src/store/answer';

import type { TallAnswers } from './useTallAnswers';

type AnswerContentProps = {
  /** The answer follows the greeting, which matters more. */
  isNote: boolean;
  message: AnswerMessage;
  tallAnswers: TallAnswers;
};

function AnswerContent({ isNote, message, tallAnswers }: AnswerContentProps) {
  const isBeingWritten = useAtomValue(streamingMessageIdState) === message.id;

  switch (message.type) {
    case RESPONSE_TYPE.EVENT:
      return <tallAnswers.Event event={message.content} />;
    case RESPONSE_TYPE.FILE:
      return <AnswerFile file={message.content} />;
    case RESPONSE_TYPE.IMAGE:
      return <AnswerImage image={message.content} />;
    case RESPONSE_TYPE.LLM_RESPONSE: {
      const { isVerified, text } = message.content;
      return <AnswerText aiOrigin={{ date: message.date, isVerified }} isBeingWritten={isBeingWritten} text={text} />;
    }
    case RESPONSE_TYPE.SKILLS:
      return <tallAnswers.Skills categories={message.content} />;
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
      return <tallAnswers.Timeline content={message.content} />;
    case UNREADABLE:
      return <AnswerError />;
  }
}

export default AnswerContent;
