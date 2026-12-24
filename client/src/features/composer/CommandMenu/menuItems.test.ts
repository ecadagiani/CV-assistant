import { describe, expect, it, vi } from 'vitest';

import type { Choice, Command, MenuItem } from './menuItems';

import { findActiveItem, findNextItem, getEntryItem, getItems } from './menuItems';

const AUTO: Choice = { id: 'auto', isChecked: false, label: 'Auto', onChoose: vi.fn() };
const LIGHT: Choice = { id: 'light', isChecked: true, label: 'Light', onChoose: vi.fn() };
const DARK: Choice = { id: 'dark', isChecked: false, label: 'Dark', onChoose: vi.fn() };

const RESTART: Command = { id: 'restart', label: 'Start over', onRun: vi.fn() };
const THEME: Command = { choices: [AUTO, LIGHT, DARK], id: 'theme', label: 'Theme' };
const CONTACT: Command = { id: 'contact', label: 'Write to Alex', onRun: vi.fn() };

const RESTART_ITEM: MenuItem = { choice: undefined, command: RESTART, id: 'restart' };
const AUTO_ITEM: MenuItem = { choice: AUTO, command: THEME, id: 'theme-auto' };
const LIGHT_ITEM: MenuItem = { choice: LIGHT, command: THEME, id: 'theme-light' };
const DARK_ITEM: MenuItem = { choice: DARK, command: THEME, id: 'theme-dark' };
const CONTACT_ITEM: MenuItem = { choice: undefined, command: CONTACT, id: 'contact' };

describe('getItems', () => {
  it('should give each choice when the command is a setting', () => {
    expect(getItems(THEME)).toStrictEqual([AUTO_ITEM, LIGHT_ITEM, DARK_ITEM]);
  });

  it('should give the command alone when it has no choice', () => {
    expect(getItems(CONTACT)).toStrictEqual([CONTACT_ITEM]);
  });

  it('should give the command alone when it is disabled', () => {
    const theme = { ...THEME, disabledReason: 'offline' };

    expect(getItems(theme)).toStrictEqual([{ choice: undefined, command: theme, id: 'theme' }]);
  });
});

describe('getEntryItem', () => {
  it('should give the current choice when the command is a setting', () => {
    expect(getEntryItem(THEME)).toStrictEqual(LIGHT_ITEM);
  });

  it('should give the first choice when the current one is filtered out', () => {
    const theme = { ...THEME, choices: [DARK, AUTO] };

    expect(getEntryItem(theme)).toStrictEqual({ choice: DARK, command: theme, id: 'theme-dark' });
  });

  it('should give the command when it has no choice', () => {
    expect(getEntryItem(CONTACT)).toStrictEqual(CONTACT_ITEM);
  });
});

describe('findActiveItem', () => {
  it('should give the last command when the visitor types nothing', () => {
    expect(findActiveItem([RESTART, THEME, CONTACT], { query: '', visitedId: null })).toStrictEqual(CONTACT_ITEM);
  });

  it('should give the first command, the best match, when the visitor types a name', () => {
    expect(findActiveItem([RESTART, THEME, CONTACT], { query: 't', visitedId: null })).toStrictEqual(RESTART_ITEM);
  });

  it('should give the item that the visitor went to when the menu still shows it', () => {
    expect(findActiveItem([RESTART, THEME, CONTACT], { query: 't', visitedId: 'theme-dark' })).toStrictEqual(DARK_ITEM);
  });

  it('should give the default item when the menu no longer shows the one that the visitor went to', () => {
    expect(findActiveItem([RESTART, THEME, CONTACT], { query: '', visitedId: 'theme-sepia' })).toStrictEqual(
      CONTACT_ITEM,
    );
  });

  it('should give nothing when no command matches', () => {
    expect(findActiveItem([], { query: 'boat', visitedId: null })).toBeUndefined();
  });
});

describe('findNextItem', () => {
  it.each([
    { from: RESTART_ITEM, key: 'ArrowDown', to: 'theme-light' },
    { from: DARK_ITEM, key: 'ArrowDown', to: 'contact' },
    { from: CONTACT_ITEM, key: 'ArrowDown', to: 'restart' },
    { from: CONTACT_ITEM, key: 'ArrowUp', to: 'theme-light' },
    { from: RESTART_ITEM, key: 'ArrowUp', to: 'contact' },
    { from: LIGHT_ITEM, key: 'ArrowRight', to: 'theme-dark' },
    { from: DARK_ITEM, key: 'ArrowRight', to: 'theme-dark' },
    { from: LIGHT_ITEM, key: 'ArrowLeft', to: 'theme-auto' },
    { from: AUTO_ITEM, key: 'ArrowLeft', to: 'theme-auto' },
  ])('should go from $from.id to $to when the key is $key', ({ from, key, to }) => {
    expect(findNextItem([RESTART, THEME, CONTACT], from, key)?.id).toBe(to);
  });

  it.each([
    { from: CONTACT_ITEM, key: 'ArrowLeft' },
    { from: CONTACT_ITEM, key: 'ArrowRight' },
    { from: LIGHT_ITEM, key: 'a' },
  ])('should leave $key to the field when the active item is $from.id', ({ from, key }) => {
    expect(findNextItem([RESTART, THEME, CONTACT], from, key)).toBeUndefined();
  });
});
