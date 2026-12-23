import type { Command } from './menuItems';

/** The words of a text, without their case nor their accents. */
const wordsOf = (text: string): string[] =>
  text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

/**
 * Keeps the commands that a query names, by the start of their words: "the" gives the theme with all its choices,
 * "the dark" or "dark" the theme with its dark choice alone.
 */
export function filterCommands(commands: readonly Command[], query: string): Command[] {
  const words = wordsOf(query);
  return commands.flatMap((command) => {
    const names = wordsOf(command.label);
    const choiceWords = words.filter((word) => !names.some((name) => name.startsWith(word)));
    if (choiceWords.length === 0) return [command];
    if (!command.choices) return [];

    const choices = command.choices.filter(({ label }) => {
      const choiceNames = wordsOf(label);
      return choiceWords.every((word) => choiceNames.some((name) => name.startsWith(word)));
    });
    return choices.length > 0 ? [{ ...command, choices }] : [];
  });
}
