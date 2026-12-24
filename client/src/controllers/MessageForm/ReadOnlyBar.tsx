import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import MenuButton from './MenuButton';
import * as Styled from './styles';
import { useCommandMenu } from './useCommandMenu';

/** In place of the input, for a conversation that is only read. The settings of the menu keep working. */
function ReadOnlyBar() {
  const { t } = useTranslation();
  const barRef = useRef<HTMLDivElement>(null);
  const menu = useCommandMenu({ barRef });

  return (
    <Styled.ReadOnlyBar $isMenuOpen={menu.isOpen} onKeyDown={menu.onKeyDown} ref={barRef}>
      <MenuButton menu={menu} />
      <Styled.ReadOnlyText>{t('Read only: nothing is sent')}</Styled.ReadOnlyText>
    </Styled.ReadOnlyBar>
  );
}

export default ReadOnlyBar;
