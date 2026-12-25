import { describe, expect, it, vi } from 'vitest';

import type { Choice, Command } from './menuItems';

import { filterCommands } from './filterCommands';

const LIGHT: Choice = { id: 'light', isChecked: true, label: 'Clair', onChoose: vi.fn() };
const DARK: Choice = { id: 'dark', isChecked: false, label: 'Sombre', onChoose: vi.fn() };

const RESTART: Command = { id: 'restart', label: 'Recommencer', onRun: vi.fn() };
const THEME: Command = { choices: [LIGHT, DARK], id: 'theme', label: 'Thème' };
const CONTACT: Command = { id: 'contact', label: 'Écrire à Alex', onRun: vi.fn() };

describe('filterCommands', () => {
  it.each(['', '  '])('should keep every command when the query is "%s"', (query) => {
    expect(filterCommands([RESTART, THEME, CONTACT], query)).toStrictEqual([RESTART, THEME, CONTACT]);
  });

  it.each(['ecr', 'ALEX', 'écrire al'])('should keep "Écrire à Alex" alone when the query is "%s"', (query) => {
    expect(filterCommands([RESTART, THEME, CONTACT], query)).toStrictEqual([CONTACT]);
  });

  it.each(['rire', 'theme rec'])('should keep nothing when the query is "%s"', (query) => {
    expect(filterCommands([RESTART, THEME, CONTACT], query)).toStrictEqual([]);
  });

  it('should keep every choice of a setting when the query names the setting alone', () => {
    expect(filterCommands([RESTART, THEME, CONTACT], 'the')).toStrictEqual([THEME]);
  });

  it.each(['theme som', 'sombre'])('should keep the dark choice alone when the query is "%s"', (query) => {
    expect(filterCommands([RESTART, THEME, CONTACT], query)).toStrictEqual([{ ...THEME, choices: [DARK] }]);
  });
});
