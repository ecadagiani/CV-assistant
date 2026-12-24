/** What the menu holds: its commands, one in each row, and the items that the keyboard goes through in them. */
import type { GlyphName } from 'src/components/Glyph/glyphs';

/** A value of a setting: it applies at once, and the menu stays open on it. */
export type Choice = {
  /** Unique in its command. */
  id: string;
  isChecked: boolean;
  label: string;
  onChoose: () => void;
};

/** Does one thing, which closes the menu, or holds the choices of a setting. */
export type Command = {
  /** Why the command does nothing for now: the row stays reachable, and shows it in place of the choices. */
  disabledReason?: string | undefined;
  id: string;
  label: string;
} & (
  | { choices: Choice[]; glyph?: undefined; onRun?: undefined }
  | { choices?: undefined; glyph?: GlyphName | undefined; onRun: () => void }
);

export type MenuItem = {
  /** Without it, the item is the command itself. */
  choice?: Choice | undefined;
  command: Command;
  /** Unique in the menu. The id of its element is menuItemId(). */
  id: string;
};

/** The id that aria-activedescendant names. */
export const menuItemId = (menuId: string, itemId: string): string => `${menuId}-${itemId}`;

/** The choices that the menu shows: a disabled command shows none. */
export const choicesOf = ({ choices = [], disabledReason }: Command): Choice[] =>
  disabledReason === undefined ? choices : [];

export const itemOf = (command: Command, choice?: Choice): MenuItem => ({
  choice,
  command,
  id: choice ? `${command.id}-${choice.id}` : command.id,
});

export function itemsOf(command: Command): MenuItem[] {
  const choices = choicesOf(command);
  return choices.length > 0 ? choices.map((choice) => itemOf(command, choice)) : [itemOf(command)];
}

/** Where the menu enters a command: its current choice, or its first one. */
export function entryOf(command: Command): MenuItem {
  const choices = choicesOf(command);
  return itemOf(command, choices.find(({ isChecked }) => isChecked) ?? choices[0]);
}

/**
 * The item that a key of the keyboard makes active: up and down go from command to command in a loop, left and right
 * from choice to choice.
 * @returns undefined when the key does not move in the menu: the field can have it
 */
export function nextItem(commands: readonly Command[], active: MenuItem, key: string): MenuItem | undefined {
  const entryAfter = (step: number) => {
    const command = commands.at((commands.indexOf(active.command) + step) % commands.length);
    return command && entryOf(command);
  };
  const choiceAfter = (step: number) => {
    const items = itemsOf(active.command);
    if (items.length === 1) return undefined;
    return items[items.findIndex(({ id }) => id === active.id) + step] ?? active;
  };

  switch (key) {
    case 'ArrowDown':
      return entryAfter(1);
    case 'ArrowLeft':
      return choiceAfter(-1);
    case 'ArrowRight':
      return choiceAfter(1);
    case 'ArrowUp':
      return entryAfter(-1);
    default:
      return undefined;
  }
}
