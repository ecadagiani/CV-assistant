import type { ReactNode, Ref } from 'react';

import * as Styled from './styles';

type ExchangeProps = {
  answers: ReactNode;
  /** The language of the question and of its answers, which the page can have left since. */
  lang?: string | undefined;
  question: ReactNode;
  ref?: Ref<HTMLElement> | undefined;
  /** The id of the title that the question draws. None for the opening of a conversation, which nobody asked. */
  titleId?: string | undefined;
};

/** A question and what answers it. The past ones step back, until the visitor points at one. The chat can focus it. */
function Exchange({ answers, lang, question, ref, titleId }: ExchangeProps) {
  return (
    // a group, not the region that a named section is: a page has few landmarks, whatever the visitor asks
    <Styled.Exchange
      $isOpening={!titleId}
      aria-labelledby={titleId}
      lang={lang}
      ref={ref}
      role={titleId && 'group'}
      tabIndex={-1}
    >
      {question}
      {answers}
    </Styled.Exchange>
  );
}

export default Exchange;
