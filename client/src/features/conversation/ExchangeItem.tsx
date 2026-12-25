import type { Ref } from 'react';

import type { Exchange } from 'src/store/exchanges';

import { isAsked } from 'src/store/exchanges';

import type { TallAnswers } from './useTallAnswers';

import AnswerContent from './AnswerContent';
import AnswerStatus from './AnswerStatus';
import ConversationStart from './ConversationStart';
import ExchangeFrame from './ExchangeFrame';
import MessageBoundary from './MessageBoundary';
import Question from './Question';

type ExchangeItemProps = {
  exchange: Exchange;
  /** The exchange starts a conversation under another one: a line separates them. */
  hasStartLine: boolean;
  isCurrent: boolean;
  ref?: Ref<HTMLElement> | undefined;
  tallAnswers: TallAnswers;
};

function ExchangeItem({ exchange, hasStartLine, isCurrent, ref, tallAnswers }: ExchangeItemProps) {
  const { answers, id, question } = exchange;
  const hasTitle = isAsked(exchange);
  const titleId = `question-${id}`;

  return (
    <ExchangeFrame lang={question?.content.language} ref={ref} titleId={hasTitle ? titleId : undefined}>
      {question && (
        <MessageBoundary message={question}>
          {hasStartLine ? (
            <ConversationStart date={question.date} />
          ) : (
            <Question message={question} titleId={titleId} />
          )}
        </MessageBoundary>
      )}
      {answers.map((answer, index) => (
        <MessageBoundary key={answer.id} message={answer}>
          <AnswerContent isNote={!hasTitle && index > 0} message={answer} tallAnswers={tallAnswers} />
        </MessageBoundary>
      ))}
      {isCurrent && <AnswerStatus />}
    </ExchangeFrame>
  );
}

export default ExchangeItem;
