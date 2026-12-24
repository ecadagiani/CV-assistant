import type { KeyboardEvent, RefObject } from 'react';

import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';

import type { MenuItem } from 'src/features/composer/CommandMenu/menuItems';

import { useFocusAfterPress } from 'src/chat/inputFocus';
import { filterCommands } from 'src/features/composer/CommandMenu/filterCommands';
import { entryOf, itemsOf, menuItemId, nextItem } from 'src/features/composer/CommandMenu/menuItems';
import { COMMAND_PREFIX } from 'src/store/input';
import { isComposing } from 'src/utils/keyboard';

import { useCommands } from './useCommands';

type CommandMenuOptions = {
  /** The bar that holds the button, the menu and the field: a press anywhere else closes the menu. */
  barRef: RefObject<HTMLElement | null>;
  /** The field where the visitor can also type a command. */
  field?: {
    /** What follows the slash, or null when the field holds no command. */
    query: null | string;
    ref: RefObject<HTMLElement | null>;
    setText: (text: string) => void;
  };
};

/**
 * The menu of the commands and its keyboard, for its two ways in. Typed: the menu is open for as long as the field
 * holds a command, and the focus stays in the field. By its button: the focus goes to the menu itself, so that a phone
 * opens no keyboard. In both cases the keys come up to the bar, whose onKeyDown they reach.
 */
export function useCommandMenu({ barRef, field }: CommandMenuOptions) {
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const allCommands = useCommands();
  const focusAfterPress = useFocusAfterPress();
  const [isOpenedByButton, setIsOpenedByButton] = useState(false);
  const [chosenId, setChosenId] = useState<null | string>(null);

  const query = field?.query ?? null;
  const isOpen = isOpenedByButton || query !== null;
  // whatever closed the menu, the next one starts on its own item
  if (!isOpen && chosenId !== null) setChosenId(null);

  const commands = filterCommands(allCommands, query ?? '');
  // the best match of what is typed, else the row that the button and the field are the nearest to
  const defaultCommand = query?.trim() ? commands[0] : commands.at(-1);
  const chosenItem = commands.flatMap(itemsOf).find(({ id }) => id === chosenId);
  const activeItem = chosenItem ?? (defaultCommand && entryOf(defaultCommand));

  const close = () => {
    setIsOpenedByButton(false);
    if (query !== null) field?.setText('');
  };

  const onRun = ({ choice, command, id }: MenuItem) => {
    if (command.disabledReason !== undefined) return;
    if (choice) {
      // the menu stays open on the choice, with every command: the language of what is typed may have changed
      setChosenId(id);
      if (query) field?.setText(COMMAND_PREFIX);
      choice.onChoose();
    } else if (command.onRun) {
      close();
      // the focus does not leave the page with the menu, when nothing else takes it
      buttonRef.current?.focus();
      focusAfterPress(command.onRun);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!isOpen || isComposing(event.nativeEvent)) return;
    if (event.key === 'Tab') {
      // the browser goes on from there: the menu leaves the page, and the focus with it
      if (isOpenedByButton) buttonRef.current?.focus();
      close();
      return;
    }
    if (event.key === 'Escape') {
      close();
      (field?.ref ?? buttonRef).current?.focus();
    } else if (event.key === 'Enter' || (event.key === ' ' && isOpenedByButton)) {
      // not for a key that is still down since it opened the menu
      if (activeItem && !event.repeat) onRun(activeItem);
    } else {
      const item = activeItem && nextItem(commands, activeItem, event.key);
      if (!item) return;
      setChosenId(item.id);
    }
    event.preventDefault();
  };

  const closeOutside = useEffectEvent((event: PointerEvent) => {
    if (event.target instanceof Node && !barRef.current?.contains(event.target)) close();
  });
  useEffect(
    function listenToPressOutside() {
      if (!isOpen) return undefined;
      const listener = (event: PointerEvent) => {
        closeOutside(event);
      };
      document.addEventListener('pointerdown', listener);
      return () => {
        document.removeEventListener('pointerdown', listener);
      };
    },
    [isOpen],
  );

  return {
    buttonProps: {
      'aria-controls': isOpen ? menuId : undefined,
      'aria-expanded': isOpen,
      onClick: () => {
        close();
        if (isOpen) buttonRef.current?.focus();
        else setIsOpenedByButton(true);
      },
      ref: buttonRef,
    },
    /** For the field that the visitor types the command in: its focus names the active item. */
    fieldProps: {
      'aria-activedescendant': query === null || !activeItem ? undefined : menuItemId(menuId, activeItem.id),
      'aria-controls': query === null ? undefined : menuId,
      onFocus: () => {
        setIsOpenedByButton(false);
      },
    },
    isOpen,
    menuProps: {
      activeId: activeItem?.id,
      commands,
      id: menuId,
      onActivate: ({ id }: MenuItem) => {
        setChosenId(id);
      },
      onRun,
    },
    onKeyDown,
    takesFocus: isOpenedByButton,
  };
}
