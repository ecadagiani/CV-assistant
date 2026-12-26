import { useTranslation } from 'react-i18next';

import type { CommandMenuControls } from './useCommandMenu';

import MenuPanel from './MenuPanel';
import * as Styled from './styles';

function CommandMenu({ controls }: { controls: CommandMenuControls }) {
  const { t } = useTranslation();
  const { buttonProps, isOpen, menuProps } = controls;

  return (
    <>
      <Styled.Button
        {...buttonProps}
        aria-haspopup="menu"
        glyph={isOpen ? 'close' : 'menu'}
        label={isOpen ? t('Close the menu') : t('Menu')}
      />
      {isOpen && <MenuPanel {...menuProps} />}
    </>
  );
}

export default CommandMenu;
