import type { ComponentProps, KeyboardEvent, RefObject } from 'react';

import { useId, useRef, useState } from 'react';

import { useFocusAfterPress } from 'src/chat/inputFocus';
import { COMMAND_PREFIX } from 'src/store/input';
import { isComposing } from 'src/utils/keyboard';

import type { MenuItem } from './menuItems';
import type { MenuPanelProps } from './MenuPanel';

import { filterCommands } from './filterCommands';
import { findActiveItem, findNextItem, getElementId } from './menuItems';
import { useCommands } from './useCommands';
import { usePressOutside } from './usePressOutside';

type CommandMenuOptions = {
  /** Holds the button, the menu and the field: a press anywhere else closes the menu. */
  barRef: RefObject<HTMLElement | null>;
  /** Where the visitor can also type a command. */
  field?: {
    /** What follows the slash, or null when the field holds no command. */
    query: null | string;
    ref: RefObject<HTMLElement | null>;
    setText: (text: string) => void;
  };
};

/** What the bar spreads on its button, its field and its menu. */
export type CommandMenuControls = {
  buttonProps: Pick<ComponentProps<'button'>, 'aria-controls' | 'aria-expanded' | 'onClick' | 'ref'>;
  /** While the visitor types a command, the focus stays in the field, which names the active item. */
  fieldProps: Pick<ComponentProps<'textarea'>, 'aria-activedescendant' | 'aria-controls' | 'onFocus'>;
  isOpen: boolean;
  menuProps: MenuPanelProps;
  /** For the bar itself: the keys pressed in the menu and in the field both bubble up to it. */
  onKeyDown: (event: KeyboardEvent) => void;
};

const takeFocus = (menu: HTMLElement | null) => {
  menu?.focus({ preventScroll: true });
};

/**
 * The command menu, which opens in two ways. Typed: it stays open as long as the field holds a command, and the focus
 * stays there. With its button: the menu takes the focus, so that a phone opens no keyboard.
 */
export function useCommandMenu({ barRef, field }: CommandMenuOptions): CommandMenuControls {
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const allCommands = useCommands();
  const focusAfterPress = useFocusAfterPress();
  const [isOpenedByButton, setIsOpenedByButton] = useState(false);
  const [visitedId, setVisitedId] = useState<null | string>(null);

  const isTyped = field !== undefined && field.query !== null;
  const query = field?.query ?? '';
  const isOpen = isOpenedByButton || isTyped;
  // whatever closed the menu, the next one starts on its default item
  if (!isOpen && visitedId !== null) setVisitedId(null);

  const commands = filterCommands(allCommands, query);
  const activeItem = findActiveItem(commands, { query, visitedId });

  const close = () => {
    setIsOpenedByButton(false);
    if (isTyped) field.setText('');
  };

  const toggle = () => {
    if (!isOpen) {
      setIsOpenedByButton(true);
      return;
    }
    close();
    buttonRef.current?.focus();
  };

  const run = ({ choice, command, id }: MenuItem) => {
    if (command.disabledReason !== undefined) return;
    if (choice) {
      // the menu stays open on the choice, with every command: the query may be in the language the visitor just left
      setVisitedId(id);
      if (query) field?.setText(COMMAND_PREFIX);
      choice.onChoose();
    } else if (command.onRun) {
      close();
      // the focus was in the menu, which leaves the page: the button gets it, unless something else does
      buttonRef.current?.focus();
      focusAfterPress(command.onRun);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!isOpen || isComposing(event.nativeEvent)) return;
    const isRunKey = event.key === 'Enter' || (event.key === ' ' && isOpenedByButton);
    const neighbor = activeItem && findNextItem(commands, activeItem, event.key);

    if (event.key === 'Tab') {
      // not prevented: the browser moves on from the button, as the menu and its focus leave the page
      if (isOpenedByButton) buttonRef.current?.focus();
      close();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
      (field?.ref ?? buttonRef).current?.focus();
    } else if (isRunKey) {
      event.preventDefault();
      // but not for the key that opened the menu and is still down
      if (activeItem && !event.repeat) run(activeItem);
    } else if (neighbor) {
      event.preventDefault();
      setVisitedId(neighbor.id);
    }
  };

  usePressOutside(barRef, { isActive: isOpen, onPress: close });

  return {
    buttonProps: {
      'aria-controls': isOpen ? menuId : undefined,
      'aria-expanded': isOpen,
      onClick: toggle,
      ref: buttonRef,
    },
    fieldProps: {
      'aria-activedescendant': isTyped && activeItem ? getElementId(menuId, activeItem.id) : undefined,
      'aria-controls': isTyped ? menuId : undefined,
      onFocus: () => {
        setIsOpenedByButton(false);
      },
    },
    isOpen,
    menuProps: {
      activeId: activeItem?.id,
      commands,
      id: menuId,
      onActivate: ({ id }) => {
        setVisitedId(id);
      },
      onRun: run,
      ref: isOpenedByButton ? takeFocus : undefined,
    },
    onKeyDown,
  };
}
