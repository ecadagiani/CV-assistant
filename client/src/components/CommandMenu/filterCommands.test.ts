import { describe, expect, it } from 'vitest';

import type { Command } from './menuItems.ts';

import { filterCommands } from './filterCommands.ts';
import { choicesOf } from './menuItems.ts';

const nothing = () => undefined;
const COMMANDS: Command[] = [
  { id: 'restart', label: 'Recommencer', onRun: nothing },
  {
    choices: [
      { id: 'light', isChecked: true, label: 'Clair', onChoose: nothing },
      { id: 'dark', isChecked: false, label: 'Sombre', onChoose: nothing },
    ],
    id: 'theme',
    label: 'Thème',
  },
  { id: 'contact', label: 'Écrire à Alex', onRun: nothing },
];

const filter = (query: string) =>
  filterCommands(COMMANDS, query).map((command) => [command.id, ...choicesOf(command).map(({ id }) => id)].join(' '));

describe('filterCommands', () => {
  it('gives every command for an empty query', () => {
    expect(filter('')).toStrictEqual(['restart', 'theme light dark', 'contact']);
    expect(filter('  ')).toHaveLength(3);
  });

  it('finds the start of a word, without case nor accents', () => {
    expect(filter('ecr')).toStrictEqual(['contact']);
    expect(filter('ALEX')).toStrictEqual(['contact']);
    expect(filter('the')).toStrictEqual(['theme light dark']);
    expect(filter('rire')).toStrictEqual([]);
  });

  it('keeps the choice that the query names, with its command or alone', () => {
    expect(filter('theme som')).toStrictEqual(['theme dark']);
    expect(filter('sombre')).toStrictEqual(['theme dark']);
    expect(filter('theme rec')).toStrictEqual([]);
  });
});
