import type { ReactNode, Ref } from 'react';

import * as Styled from './styles';

type ExchangeProps = {
  answers: ReactNode;
  question: ReactNode;
  ref?: Ref<HTMLElement> | undefined;
};

/** A question and what answers it. The past ones step back, until the visitor points at one. The chat can focus it. */
function Exchange({ answers, question, ref }: ExchangeProps) {
  return (
    <Styled.Exchange ref={ref} tabIndex={-1}>
      {question}
      {answers}
    </Styled.Exchange>
  );
}

export default Exchange;
