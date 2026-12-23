import type { ReactNode } from 'react';

import { useTranslation } from 'react-i18next';

import { useScrollBox } from 'src/hooks/useScrollBox';

import * as Styled from './styles';

/** Lines of code, in a frame that scrolls when one of them is longer than it. */
function CodeBlock({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  const { boxProps, contentRef } = useScrollBox(t('Code'), 'group');
  return (
    <Styled.CodeFrame {...boxProps}>
      <Styled.CodeLines ref={contentRef}>{children}</Styled.CodeLines>
    </Styled.CodeFrame>
  );
}

export default CodeBlock;
