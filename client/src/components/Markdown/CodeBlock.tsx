import type { ReactNode } from 'react';

import { useTranslation } from 'react-i18next';

import * as Styled from './styles';

/** Lines of code, which scroll sideways in their own frame: the keyboard needs the focus to do it. */
function CodeBlock({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Styled.CodeBlock aria-label={t('Code')} role="group" tabIndex={0}>
      {children}
    </Styled.CodeBlock>
  );
}

export default CodeBlock;
