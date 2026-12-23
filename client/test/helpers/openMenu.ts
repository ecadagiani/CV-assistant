/** The menu of the input: its rows by the text that names them, its keyboard, and the item that the keyboard is on. */
import { fireEvent, screen } from '@testing-library/react';

export const menuButton = () => screen.getByRole('button', { name: /^(Menu|Close the menu)$/ });

export const isMenuOpen = () => screen.queryByRole('menu') !== null;

export function openMenu(): HTMLElement {
  fireEvent.click(menuButton());
  return screen.getByRole('menu', { name: 'Menu' });
}

/** The names of the rows, from top to bottom. */
export const menuRows = () =>
  [...screen.getByRole('menu').children].map((row) => row.getAttribute('aria-label') ?? row.firstChild?.textContent);

export const command = (name: RegExp | string) => screen.getByRole('menuitem', { name });

export const choice = (name: string) => screen.getByRole('menuitemradio', { name });

/** Presses a key where the focus is. */
export const press = (key: string, { repeat = false } = {}) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key, repeat });

/** The text of the item that aria-activedescendant names on the element that has the focus. */
export function activeItem(): null | string | undefined {
  const id = document.activeElement?.getAttribute('aria-activedescendant');
  return id ? document.getElementById(id)?.textContent : null;
}
