import type { ReactNode, Ref } from 'react';

import * as Styled from './styles';

type ExchangeFrameProps = {
  children: ReactNode;
  /** The language of the exchange: the page may have changed its own since. */
  lang?: string | undefined;
  ref?: Ref<HTMLElement> | undefined;
  /** The id of the question. None when the visitor has only opened the conversation. */
  titleId?: string | undefined;
};

/** The chat can focus it. Past exchanges are dimmed until the visitor points at one. */
function ExchangeFrame({ children, lang, ref, titleId }: ExchangeFrameProps) {
  return (
    // a group: a named section would be a landmark, and a page should have few of them
    <Styled.ExchangeFrame
      $isOpening={!titleId}
      aria-labelledby={titleId}
      lang={lang}
      ref={ref}
      role={titleId && 'group'}
      tabIndex={-1}
    >
      {children}
    </Styled.ExchangeFrame>
  );
}

export default ExchangeFrame;
