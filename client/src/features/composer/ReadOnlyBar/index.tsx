import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import CommandMenu from '../CommandMenu';
import { useCommandMenu } from '../CommandMenu/useCommandMenu';
import * as Styled from './styles';

/** Takes the place of the field in a read-only conversation, where the settings of the menu still work. */
function ReadOnlyBar() {
  const { t } = useTranslation();
  const barRef = useRef<HTMLDivElement>(null);
  const menu = useCommandMenu({ barRef });

  return (
    <Styled.Bar $isMenuOpen={menu.isOpen} onKeyDown={menu.onKeyDown} ref={barRef}>
      <CommandMenu controls={menu} />
      <Styled.Text>{t('Read only: nothing is sent')}</Styled.Text>
    </Styled.Bar>
  );
}

export default ReadOnlyBar;
