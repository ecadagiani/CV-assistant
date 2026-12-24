import type { ReactNode } from 'react';

import { useTranslation } from 'react-i18next';

import { useScrollBox } from 'src/hooks/useScrollBox';

import * as Styled from './styles';

/** A table, in a box of its own that scrolls when its columns need more than the width of the text. */
function Table({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  const { boxProps, contentRef } = useScrollBox(t('Table'), 'group');
  return (
    <Styled.TableBox {...boxProps}>
      <Styled.Table ref={contentRef}>{children}</Styled.Table>
    </Styled.TableBox>
  );
}

export default Table;
