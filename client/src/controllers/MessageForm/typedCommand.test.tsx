import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { activeItem, isMenuOpen, menuRows, press } from '../../../test/helpers/openMenu.ts';
import { getStoreValue, renderWithStore } from '../../../test/helpers/store.tsx';
import { restartConversation } from '../../chat/socket/conversation.ts';
import { themePreferenceState } from '../../store/settings.ts';
import MessageForm from './index.tsx';

vi.mock('../../chat/socket/conversation.ts');

const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Your question' });
const type = (value: string) => {
  act(() => {
    field().focus();
  });
  fireEvent.change(field(), { target: { value } });
};
/** Types the slash in the empty field first: it opens the menu. */
const typeCommand = (value: string) => {
  type('/');
  type(value);
};

describe('the menu opened by a slash', () => {
  it('filters the commands, with the focus in the field, and sends nothing', () => {
    renderWithStore(<MessageForm />);
    typeCommand('/');
    expect(menuRows()).toHaveLength(5);
    expect(activeItem()).toBe('Write to Eden');

    typeCommand('/the dark');

    expect(document.activeElement).toBe(field());
    expect(menuRows()).toStrictEqual(['Theme']);
    expect(activeItem()).toBe('Dark');
    expect(screen.getByRole('button', { name: 'Send' }).getAttribute('aria-disabled')).toBe('true');

    press('Enter');
    expect(getStoreValue(themePreferenceState)).toBe('dark');
    expect(fakeSocket.emitted).toStrictEqual([]);
    // every command again, on the choice that was made
    expect(field().value).toBe('/');
    expect(menuRows()).toHaveLength(5);
    expect(activeItem()).toBe('Dark');
  });

  it('runs the first command that matches, and empties the field', () => {
    renderWithStore(<MessageForm />);
    typeCommand('/st');

    press('Enter');

    expect(restartConversation).toHaveBeenCalledOnce();
    expect(field().value).toBe('');
    expect(isMenuOpen()).toBe(false);
  });

  it('says that no command has this name, and does nothing on Enter', () => {
    renderWithStore(<MessageForm />);
    typeCommand('/');
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');

    // the same element, which a screen reader already knows
    typeCommand('/nothing');
    expect(status.textContent).toBe('No command with this name.');
    press('Enter');

    expect(field().value).toBe('/nothing');
    expect(fakeSocket.emitted).toStrictEqual([]);
  });

  it('empties the field with Escape, and leaves the caret keys to it', () => {
    renderWithStore(<MessageForm />);
    typeCommand('/start');
    expect(press('ArrowLeft')).toBe(true);
    expect(press(' ')).toBe(true);

    press('Escape');

    expect(field().value).toBe('');
    expect(isMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(field());
  });

  it('empties the field with a press outside, and leaves every command to the next slash', () => {
    renderWithStore(<MessageForm />);
    typeCommand('/start');

    fireEvent.pointerDown(document.body);
    expect(field().value).toBe('');
    expect(isMenuOpen()).toBe(false);

    typeCommand('/');
    press('ArrowDown');
    expect(activeItem()).toContain('Start over');
    type('');
    type('/');
    expect(activeItem()).toBe('Write to Eden');
  });

  it('is not for a slash in front of a question: the question stays, and leaves as it is', () => {
    renderWithStore(<MessageForm />);
    type('What does Alex do?');

    type('/What does Alex do?');
    expect(isMenuOpen()).toBe(false);
    press('Escape');
    fireEvent.pointerDown(document.body);
    expect(field().value).toBe('/What does Alex do?');

    press('Enter');
    expect(fakeSocket.emittedPayloads('send_userMessage')).toMatchObject([
      { content: { text: '/What does Alex do?' } },
    ]);
  });

  it('leaves the keys of a composition to the keyboard', () => {
    renderWithStore(<MessageForm />);
    typeCommand('/start');

    fireEvent.keyDown(field(), { isComposing: true, key: 'Enter' });

    expect(restartConversation).not.toHaveBeenCalled();
  });
});
