import type { MouseEvent, PointerEvent, Ref } from 'react';

import { useTranslation } from 'react-i18next';

import Glyph from 'src/components/Glyph';

import type { Command, MenuItem } from './menuItems';

import { choicesOf, entryOf, itemOf, itemsOf, menuItemId } from './menuItems';
import * as Styled from './styles';

type CommandMenuProps = {
  /** The id of the item that the keyboard is on. The focus itself stays on the menu, or in a field. */
  activeId: string | undefined;
  commands: Command[];
  id: string;
  onActivate: (item: MenuItem) => void;
  onRun: (item: MenuItem) => void;
  ref?: Ref<HTMLDivElement> | undefined;
};

type CommandRowProps = { command: Command } & Pick<CommandMenuProps, 'activeId' | 'id' | 'onActivate' | 'onRun'>;

/** A press in the menu leaves the focus where it is: in a field, the keyboard of a phone stays open. */
const keepFocus = (event: MouseEvent) => {
  event.preventDefault();
};

/** In a window too low for the menu, the keyboard brings its item under the eyes. */
const showItem = (item: HTMLElement | null) => {
  item?.scrollIntoView({ block: 'nearest' });
};

function CommandRow({ activeId, command, id: menuId, onActivate, onRun }: CommandRowProps) {
  const { disabledReason, glyph, label } = command;
  const choices = choicesOf(command);
  const isActive = itemsOf(command).some(({ id }) => id === activeId);
  const activate = ({ movementX, movementY }: PointerEvent) => {
    // Safari also tells a move when a row scrolls under a still pointer: the keyboard would never leave that row
    const isMoved = movementX !== 0 || movementY !== 0;
    if (isMoved && !isActive) onActivate(entryOf(command));
  };

  if (choices.length > 0)
    return (
      <Styled.Row $isActive={isActive} aria-label={label} onPointerMove={activate} role="group">
        <span aria-hidden="true">{label}</span>
        <Styled.Choices>
          {choices.map((choice) => {
            const item = itemOf(command, choice);
            return (
              <Styled.Choice
                $isActive={item.id === activeId}
                aria-checked={choice.isChecked}
                id={menuItemId(menuId, item.id)}
                key={item.id}
                onClick={() => {
                  onRun(item);
                }}
                ref={item.id === activeId ? showItem : undefined}
                role="menuitemradio"
              >
                <span>{choice.label}</span>
              </Styled.Choice>
            );
          })}
        </Styled.Choices>
      </Styled.Row>
    );

  return (
    <Styled.Row
      $isActive={isActive}
      aria-disabled={disabledReason !== undefined || undefined}
      id={menuItemId(menuId, command.id)}
      onClick={() => {
        onRun(itemOf(command));
      }}
      onPointerMove={activate}
      ref={isActive ? showItem : undefined}
      role="menuitem"
    >
      <span>{label}</span>
      {disabledReason ? <Styled.Reason>{disabledReason}</Styled.Reason> : glyph && <Glyph name={glyph} />}
    </Styled.Row>
  );
}

/**
 * What the visitor can do with the page, one command in each row. It only shows: who opens it holds the active item and
 * the keyboard, since the focus can stay in the field where the visitor types the name of a command.
 */
function CommandMenu({ activeId, commands, id, onActivate, onRun, ref }: CommandMenuProps) {
  const { t } = useTranslation();
  const hasCommands = commands.length > 0;

  return (
    <Styled.Panel id={id} onMouseDown={keepFocus}>
      {hasCommands && (
        <Styled.Menu
          aria-activedescendant={activeId && menuItemId(id, activeId)}
          aria-label={t('Menu')}
          ref={ref}
          role="menu"
          tabIndex={-1}
        >
          {commands.map((command) => (
            <CommandRow
              activeId={activeId}
              command={command}
              id={id}
              key={command.id}
              onActivate={onActivate}
              onRun={onRun}
            />
          ))}
        </Styled.Menu>
      )}
      {/* in the page before its text, which a screen reader says only then */}
      <Styled.Nothing role="status">{!hasCommands && t('No command with this name')}</Styled.Nothing>
    </Styled.Panel>
  );
}

export default CommandMenu;
