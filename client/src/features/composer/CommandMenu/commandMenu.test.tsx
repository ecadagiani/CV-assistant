import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { restartConversation } from 'src/chat/connection/conversation';
import i18n from 'src/i18n';
import { answerState } from 'src/store/answer';
import { isFaceFrozenState, themePreferenceState } from 'src/store/settings';
import { isReadOnlyState } from 'src/store/urlFlags';
import { MEDIA } from 'src/styles/breakpoints';

import { fakeSocket } from '../../../../test/helpers/fakeSocket';
import { matchQueries } from '../../../../test/helpers/matchMedia';
import {
  activeItem,
  choice,
  command,
  isMenuOpen,
  menuButton,
  menuRows,
  openMenu,
  press,
} from '../../../../test/helpers/openMenu';
import { getStoreValue, renderWithStore, setStoreValue } from '../../../../test/helpers/store';
import MessageForm from '../MessageForm';

vi.mock('src/chat/connection/conversation');

const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: /Your question|Votre question/ });
const type = (value: string) => fireEvent.change(field(), { target: { value } });

describe('the menu opened by its button', () => {
  it('takes the focus, with the last command active, and shows what is chosen', () => {
    renderWithStore(<MessageForm />);
    expect(menuButton().getAttribute('aria-expanded')).toBe('false');

    const menu = openMenu();

    expect(document.activeElement).toBe(menu);
    expect(menuButton().getAttribute('aria-expanded')).toBe('true');
    expect(menuRows()).toStrictEqual(['Start over', 'Language', 'Theme', 'Face', 'Write to Eden']);
    expect(activeItem()).toBe('Write to Eden');
    const checked = screen.getAllByRole('menuitemradio', { checked: true });
    expect(checked.map(({ textContent }) => textContent)).toStrictEqual(['EN', 'Auto', 'Moving']);
  });

  it('moves with the arrows, and changes a setting with Enter or Space without closing', () => {
    renderWithStore(<MessageForm />);
    openMenu();

    press('ArrowUp');
    expect(activeItem()).toBe('Moving');
    press('ArrowRight');
    press('Enter');
    expect(getStoreValue(isFaceFrozenState)).toBe(true);

    press('ArrowUp');
    expect(activeItem()).toBe('Auto');
    press('ArrowRight');
    press('ArrowRight');
    press(' ');
    expect(getStoreValue(themePreferenceState)).toBe('dark');
    expect(choice('Dark').getAttribute('aria-checked')).toBe('true');
    expect(isMenuOpen()).toBe(true);
  });

  it('keeps its place when the language changes', async () => {
    renderWithStore(<MessageForm />);
    openMenu();

    fireEvent.click(choice('FR'));
    await act(async () => {
      await Promise.resolve();
    });

    expect(i18n.language).toBe('fr');
    expect(menuRows()).toContain('Recommencer');
    expect(activeItem()).toBe('FR');
  });

  it('starts over and closes, then lets the visitor type with a mouse', () => {
    matchQueries(MEDIA.fine);
    renderWithStore(<MessageForm />);
    openMenu();

    fireEvent.click(command('Start over'));

    expect(restartConversation).toHaveBeenCalledOnce();
    expect(isMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(field());
  });

  it('asks for the contact form, and gives the focus back to its button on a touch screen', () => {
    renderWithStore(<MessageForm />);
    openMenu();

    fireEvent.click(command('Write to Eden'));

    expect(fakeSocket.emittedPayloads('send_userMessage')).toMatchObject([
      { content: { payload: 'contact_simple', text: 'Write to Eden' } },
    ]);
    expect(document.activeElement).toBe(menuButton());
  });

  it('closes with Escape, with its button, with a press outside, and with the focus of the field', () => {
    renderWithStore(<MessageForm />);

    openMenu();
    press('Escape');
    expect(isMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(field());

    openMenu();
    fireEvent.click(menuButton());
    expect(isMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(menuButton());

    fireEvent.pointerDown(openMenu());
    expect(isMenuOpen()).toBe(true);
    fireEvent.pointerDown(document.body);
    expect(isMenuOpen()).toBe(false);

    openMenu();
    act(() => {
      field().focus();
    });
    expect(isMenuOpen()).toBe(false);
  });

  it('runs nothing with the Enter that opened it, for as long as the key is down', () => {
    renderWithStore(<MessageForm />);
    openMenu();

    press('Enter', { repeat: true });

    expect(isMenuOpen()).toBe(true);
    expect(fakeSocket.emitted).toStrictEqual([]);
  });

  it('stays on the item of the keyboard when a row scrolls under a pointer that does not move', () => {
    renderWithStore(<MessageForm />);
    openMenu();
    press('ArrowUp');

    fireEvent.pointerMove(command('Start over'), { movementX: 0, movementY: 0 });
    expect(activeItem()).toBe('Moving');

    fireEvent.pointerMove(command('Start over'), { movementY: 1 });
    expect(activeItem()).toContain('Start over');
  });

  it('forgets the row under the pointer once it is closed', () => {
    renderWithStore(<MessageForm />);
    openMenu();
    fireEvent.pointerMove(command('Start over'), { movementY: 1 });
    expect(activeItem()).toContain('Start over');

    act(() => {
      field().focus();
    });
    type('/');

    expect(activeItem()).toBe('Write to Eden');
  });

  it('closes with Tab, which leaves from the button', () => {
    renderWithStore(<MessageForm />);
    openMenu();

    expect(press('Tab')).toBe(true); // the browser moves the focus

    expect(isMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(menuButton());
  });
});

describe('a command that does nothing for now', () => {
  const reasonOf = (name: RegExp) => command(name).lastChild?.textContent;

  it('says that the page is offline, stays reachable, and sends nothing', () => {
    renderWithStore(<MessageForm />, { isConnected: false });
    openMenu();
    expect(command(/Start over/).getAttribute('aria-disabled')).toBe('true');
    expect(reasonOf(/Start over/)).toBe('offline');
    expect(reasonOf(/Write to Eden/)).toBe('offline');

    expect(activeItem()).toContain('Write to Eden');
    press('Enter');
    fireEvent.click(command(/Start over/));

    expect(isMenuOpen()).toBe(true);
    expect(restartConversation).not.toHaveBeenCalled();
    expect(fakeSocket.emitted).toStrictEqual([]);
  });

  it('says that the conversation is only read, that an answer comes first, and that the system stops the face', () => {
    matchQueries('(prefers-reduced-motion: reduce)');
    renderWithStore(<MessageForm />);
    openMenu();
    expect(reasonOf(/Face/)).toBe('still, set by your system');
    expect(command('Start over').getAttribute('aria-disabled')).toBeNull();

    setStoreValue(answerState, 'pending');
    expect(reasonOf(/Write to Eden/)).toBe('after the answer');
    expect(command('Start over').getAttribute('aria-disabled')).toBeNull();

    setStoreValue(isReadOnlyState, true);
    expect(reasonOf(/Start over/)).toBe('read only');
    expect(reasonOf(/Write to Eden/)).toBe('read only');
  });
});
