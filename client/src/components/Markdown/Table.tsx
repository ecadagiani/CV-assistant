import type { ReactNode } from 'react';

import { useTranslation } from 'react-i18next';

import * as Styled from './styles';
import { useScrollBox } from './useScrollBox';

/** A table, in a box of its own that scrolls when its columns need more than the width of the text. */
function Table({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  const { boxProps, contentRef } = useScrollBox(t('Table'));
  return (
    <Styled.TableBox {...boxProps}>
      <Styled.Table ref={contentRef}>{children}</Styled.Table>
    </Styled.TableBox>
  );
}

export default Table;
