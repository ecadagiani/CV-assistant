import type { Ref } from 'react';

import type { Exchange as StoredExchange } from 'src/store/exchanges';

import { isAsked } from 'src/store/exchanges';

import type { Layouts } from './useLayouts';

import AnswerContent from './AnswerContent';
import AnswerStatus from './AnswerStatus';
import ConversationStart from './ConversationStart';
import Exchange from './Exchange';
import MessageBoundary from './MessageBoundary';
import Question from './Question';

type ExchangeItemProps = {
  exchange: StoredExchange;
  /** The exchange starts a conversation under another one: a line separates them. */
  hasStartLine: boolean;
  isCurrent: boolean;
  layouts: Layouts;
  ref?: Ref<HTMLElement> | undefined;
};

function ExchangeItem({ exchange, hasStartLine, isCurrent, layouts, ref }: ExchangeItemProps) {
  const { answers, id, question } = exchange;
  const hasTitle = isAsked(exchange);
  const titleId = `question-${id}`;

  return (
    <Exchange lang={question?.content.language} ref={ref} titleId={hasTitle ? titleId : undefined}>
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
          <AnswerContent isNote={!hasTitle && index > 0} layouts={layouts} message={answer} />
        </MessageBoundary>
      ))}
      {isCurrent && <AnswerStatus />}
    </Exchange>
  );
}

export default ExchangeItem;
