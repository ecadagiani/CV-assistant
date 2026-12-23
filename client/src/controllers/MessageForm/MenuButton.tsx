import { useTranslation } from 'react-i18next';

import CommandMenu from 'src/components/CommandMenu';

import type { useCommandMenu } from './useCommandMenu';

import * as Styled from './styles';

const takeFocus = (menu: HTMLElement | null) => {
  menu?.focus({ preventScroll: true });
};

/** The button of the menu, and the menu that stands on the bar while it is open. */
function MenuButton({ menu }: { menu: ReturnType<typeof useCommandMenu> }) {
  const { t } = useTranslation();
  const { buttonProps, isOpen, menuProps, takesFocus } = menu;

  return (
    <>
      <Styled.MenuButton
        {...buttonProps}
        aria-haspopup="menu"
        glyph={isOpen ? 'close' : 'menu'}
        label={isOpen ? t('Close the menu') : t('Menu')}
      />
      {isOpen && <CommandMenu {...menuProps} ref={takesFocus ? takeFocus : undefined} />}
    </>
  );
}

export default MenuButton;
