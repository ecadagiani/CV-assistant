/** What the menu holds, one command per row, and how the arrow keys move through it. */
import type { GlyphName } from 'src/ui/Glyph/glyphs';

/** A value of a setting: it applies at once, and the menu stays open on it. */
export type Choice = {
  /** Unique in its command. */
  id: string;
  isChecked: boolean;
  label: string;
  onChoose: () => void;
};

/** Either does one thing and closes the menu, or holds the choices of a setting. */
export type Command = {
  /** Why the command does nothing for now. Its row stays reachable, and shows this in place of the choices. */
  disabledReason?: string | undefined;
  id: string;
  label: string;
} & (
  | { choices: Choice[]; glyph?: undefined; onRun?: undefined }
  | { choices?: undefined; glyph?: GlyphName | undefined; onRun: () => void }
);

/** Where the keyboard can be: on a choice, or on a command that shows none. */
export type MenuItem = {
  choice?: Choice | undefined;
  command: Command;
  /** Unique in the menu. */
  id: string;
};

/** The id of an item in the page, for aria-activedescendant. */
export const getElementId = (menuId: string, itemId: string): string => `${menuId}-${itemId}`;

export const getShownChoices = ({ choices = [], disabledReason }: Command): Choice[] =>
  disabledReason === undefined ? choices : [];

export const toMenuItem = (command: Command, choice?: Choice): MenuItem => ({
  choice,
  command,
  id: choice ? `${command.id}-${choice.id}` : command.id,
});

export function getItems(command: Command): MenuItem[] {
  const choices = getShownChoices(command);
  return choices.length > 0 ? choices.map((choice) => toMenuItem(command, choice)) : [toMenuItem(command)];
}

/** Where the keyboard enters a command: its current choice, or its first one. */
export function getEntryItem(command: Command): MenuItem {
  const choices = getShownChoices(command);
  return toMenuItem(command, choices.find(({ isChecked }) => isChecked) ?? choices[0]);
}

/**
 * The item that the visitor went to, as long as the menu shows it. Otherwise the best match for what they type, or the
 * last row, the closest to the button and the field.
 */
export function findActiveItem(
  commands: readonly Command[],
  { query, visitedId }: { query: string; visitedId: null | string },
): MenuItem | undefined {
  const visitedItem = commands.flatMap(getItems).find(({ id }) => id === visitedId);
  if (visitedItem) return visitedItem;
  const command = query.trim() ? commands[0] : commands.at(-1);
  return command && getEntryItem(command);
}

/** Moves from command to command, and wraps around. */
function stepToCommand(commands: readonly Command[], { command }: MenuItem, step: number): MenuItem | undefined {
  const nextCommand = commands.at((commands.indexOf(command) + step) % commands.length);
  return nextCommand && getEntryItem(nextCommand);
}

/** Moves from choice to choice, and stops at each end. */
function stepToChoice(active: MenuItem, step: number): MenuItem | undefined {
  const items = getItems(active.command);
  if (items.length === 1) return undefined;
  return items[items.findIndex(({ id }) => id === active.id) + step] ?? active;
}

/** The item that an arrow key leads to. Undefined for a key that does not move in the menu, which the field can use. */
export function findNextItem(commands: readonly Command[], active: MenuItem, key: string): MenuItem | undefined {
  switch (key) {
    case 'ArrowDown':
      return stepToCommand(commands, active, 1);
    case 'ArrowLeft':
      return stepToChoice(active, -1);
    case 'ArrowRight':
      return stepToChoice(active, 1);
    case 'ArrowUp':
      return stepToCommand(commands, active, -1);
    default:
      return undefined;
  }
}
