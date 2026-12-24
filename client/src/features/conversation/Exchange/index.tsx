import type { ReactNode, Ref } from 'react';

import * as Styled from './styles';

type ExchangeProps = {
  children: ReactNode;
  /** The language of the exchange: the page may have changed since. */
  lang?: string | undefined;
  ref?: Ref<HTMLElement> | undefined;
  /** The id of the question. None for the opening of a conversation, which nobody asked. */
  titleId?: string | undefined;
};

/** The frame of an exchange, which the chat can focus. Past exchanges are dimmed until the visitor points at one. */
function Exchange({ children, lang, ref, titleId }: ExchangeProps) {
  return (
    // a group, not the region that a named section would be: landmarks must stay few, whatever the visitor asks
    <Styled.Exchange
      $isOpening={!titleId}
      aria-labelledby={titleId}
      lang={lang}
      ref={ref}
      role={titleId && 'group'}
      tabIndex={-1}
    >
      {children}
    </Styled.Exchange>
  );
}

export default Exchange;
