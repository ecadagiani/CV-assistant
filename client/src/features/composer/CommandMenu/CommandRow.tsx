import type { PointerEvent } from 'react';

import Glyph from 'src/ui/Glyph';

import type { Command, MenuItem } from './menuItems';

import { getElementId, getEntryItem, getItems, getShownChoices, toMenuItem } from './menuItems';
import * as Styled from './styles';

type CommandRowProps = {
  activeId: string | undefined;
  command: Command;
  menuId: string;
  onActivate: (item: MenuItem) => void;
  onRun: (item: MenuItem) => void;
};

/** Brings the active item into view when the window is too short for the whole menu. */
const showItem = (item: HTMLElement | null) => {
  item?.scrollIntoView({ block: 'nearest' });
};

/** A command to run, or a setting and its choices. */
function CommandRow({ activeId, command, menuId, onActivate, onRun }: CommandRowProps) {
  const { disabledReason, glyph, label } = command;
  const choices = getShownChoices(command);
  const isActive = getItems(command).some(({ id }) => id === activeId);

  const activate = ({ movementX, movementY }: PointerEvent) => {
    // Safari also sends this event when a row scrolls under a still pointer: the keyboard would never leave that row
    const isMoved = movementX !== 0 || movementY !== 0;
    if (isMoved && !isActive) onActivate(getEntryItem(command));
  };

  if (choices.length > 0) {
    return (
      <Styled.Row $isActive={isActive} aria-label={label} onPointerMove={activate} role="group">
        <span aria-hidden="true">{label}</span>
        <Styled.Choices>
          {choices.map((choice) => {
            const item = toMenuItem(command, choice);
            return (
              <Styled.Choice
                $isActive={item.id === activeId}
                aria-checked={choice.isChecked}
                id={getElementId(menuId, item.id)}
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
  }

  return (
    <Styled.Row
      $isActive={isActive}
      aria-disabled={disabledReason !== undefined || undefined}
      id={getElementId(menuId, command.id)}
      onClick={() => {
        onRun(toMenuItem(command));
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

export default CommandRow;
