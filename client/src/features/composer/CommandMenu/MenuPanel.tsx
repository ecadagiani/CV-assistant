import type { MouseEvent, Ref } from 'react';

import { useTranslation } from 'react-i18next';

import type { Command, MenuItem } from './menuItems';

import CommandRow from './CommandRow';
import { getElementId } from './menuItems';
import * as Styled from './styles';

export type MenuPanelProps = {
  /** The item the keyboard is on. The focus itself stays on the menu, or in the field. */
  activeId: string | undefined;
  commands: Command[];
  id: string;
  onActivate: (item: MenuItem) => void;
  onRun: (item: MenuItem) => void;
  ref?: Ref<HTMLDivElement> | undefined;
};

/** A press in the menu leaves the focus in the field, so a phone keeps its keyboard open. */
const keepFocus = (event: MouseEvent) => {
  event.preventDefault();
};

function MenuPanel({ activeId, commands, id, onActivate, onRun, ref }: MenuPanelProps) {
  const { t } = useTranslation();
  const hasCommands = commands.length > 0;

  return (
    <Styled.Panel id={id} onMouseDown={keepFocus}>
      {hasCommands && (
        <Styled.Menu
          aria-activedescendant={activeId && getElementId(id, activeId)}
          aria-label={t('Menu')}
          ref={ref}
          role="menu"
          tabIndex={-1}
        >
          {commands.map((command) => (
            <CommandRow
              activeId={activeId}
              command={command}
              key={command.id}
              menuId={id}
              onActivate={onActivate}
              onRun={onRun}
            />
          ))}
        </Styled.Menu>
      )}
      {/* always in the page: a screen reader only announces the text added to it later */}
      <Styled.Nothing role="status">{!hasCommands && t('No command with this name')}</Styled.Nothing>
    </Styled.Panel>
  );
}

export default MenuPanel;
