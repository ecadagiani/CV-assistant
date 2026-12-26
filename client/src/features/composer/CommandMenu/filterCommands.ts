import type { Command } from './menuItems';

/** The words of a text, without case or accents. */
const splitWords = (text: string): string[] =>
  text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

const isStartOfAny = (word: string, names: readonly string[]): boolean => names.some((name) => name.startsWith(word));

/**
 * Keeps the commands that match a query, by the start of their words: "the" gives the theme with all its choices,
 * "the dark" or "dark" the theme with its dark choice alone.
 */
export function filterCommands(commands: readonly Command[], query: string): Command[] {
  const words = splitWords(query);
  return commands.flatMap((command) => {
    const commandNames = splitWords(command.label);
    const choiceWords = words.filter((word) => !isStartOfAny(word, commandNames));
    if (choiceWords.length === 0) return [command];
    if (!command.choices) return [];

    const choices = command.choices.filter(({ label }) => {
      const choiceNames = splitWords(label);
      return choiceWords.every((word) => isStartOfAny(word, choiceNames));
    });
    return choices.length > 0 ? [{ ...command, choices }] : [];
  });
}
