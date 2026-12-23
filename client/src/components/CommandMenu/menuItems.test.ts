import { describe, expect, it } from 'vitest';

import type { Command } from './menuItems.ts';

import { entryOf, itemOf, itemsOf, nextItem } from './menuItems.ts';

const choice = (label: string, isChecked = false) => ({
  id: label.toLowerCase(),
  isChecked,
  label,
  onChoose: () => undefined,
});
const [AUTO, LIGHT, DARK] = [choice('Auto'), choice('Light', true), choice('Dark')];
const action = (id: string, label: string): Command => ({ id, label, onRun: () => undefined });
const RESTART = action('restart', 'Start over');
const THEME: Command = { choices: [AUTO, LIGHT, DARK], id: 'theme', label: 'Theme' };
const CONTACT = action('contact', 'Write to Alex');
const COMMANDS = [RESTART, THEME, CONTACT];

describe('itemsOf', () => {
  it('goes through the choices of a setting, unless it is disabled', () => {
    expect(itemsOf(THEME).map(({ id }) => id)).toStrictEqual(['theme-auto', 'theme-light', 'theme-dark']);
    expect(itemsOf({ ...THEME, disabledReason: 'offline' })).toMatchObject([{ choice: undefined, id: 'theme' }]);
    expect(itemsOf(CONTACT)).toStrictEqual([itemOf(CONTACT)]);
  });
});

describe('entryOf', () => {
  it('enters a setting by its current choice, or by its first one', () => {
    expect(entryOf(THEME).choice).toBe(LIGHT);
    expect(entryOf({ ...THEME, choices: [DARK, AUTO] }).choice).toBe(DARK);
    expect(entryOf(CONTACT)).toStrictEqual(itemOf(CONTACT));
  });
});

describe('nextItem', () => {
  const next = (active: Parameters<typeof nextItem>[1], key: string) => nextItem(COMMANDS, active, key);

  it('goes up and down from command to command, in a loop', () => {
    expect(next(itemOf(RESTART), 'ArrowDown')).toStrictEqual(itemOf(THEME, LIGHT));
    expect(next(itemOf(THEME, DARK), 'ArrowDown')).toStrictEqual(itemOf(CONTACT));
    expect(next(itemOf(CONTACT), 'ArrowDown')).toStrictEqual(itemOf(RESTART));
    expect(next(itemOf(RESTART), 'ArrowUp')).toStrictEqual(itemOf(CONTACT));
  });

  it('goes left and right from choice to choice, and stops at the ends', () => {
    expect(next(itemOf(THEME, LIGHT), 'ArrowRight')).toStrictEqual(itemOf(THEME, DARK));
    expect(next(itemOf(THEME, DARK), 'ArrowRight')).toStrictEqual(itemOf(THEME, DARK));
    expect(next(itemOf(THEME, AUTO), 'ArrowLeft')).toStrictEqual(itemOf(THEME, AUTO));
  });

  it('leaves the other keys to the field: a letter, and left and right on a command without choices', () => {
    expect(next(itemOf(CONTACT), 'ArrowLeft')).toBeUndefined();
    expect(next(itemOf(THEME, LIGHT), 'a')).toBeUndefined();
  });
});
