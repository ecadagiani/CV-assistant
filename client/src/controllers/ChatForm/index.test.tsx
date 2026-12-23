import { act, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { matchQueries } from '../../../test/helpers/matchMedia.ts';
import { isMenuOpen, menuButton, openMenu, press } from '../../../test/helpers/openMenu.ts';
import { getStoreValue, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { ScrollChatContext } from '../../chat/scroll.ts';
import { INPUT_TYPE } from '../../constants/index.ts';
import { incognitoState } from '../../store/chat.ts';
import { inputTypeState } from '../../store/input.ts';
import { themePreferenceState } from '../../store/settings.ts';
import { MEDIA } from '../../styles/breakpoints.ts';
import ChatForm from './index.tsx';

const CONTACT = { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE };

describe('ChatForm', () => {
  it('shows the form that the server asks for, and the answer that comes with it', () => {
    const showCurrentExchange = vi.fn();
    renderWithStore(
      <ScrollChatContext value={{ focusCurrentExchange: vi.fn(), showCurrentExchange }}>
        <ChatForm />
      </ScrollChatContext>,
    );
    expect(screen.getByRole('textbox', { name: 'Your question' })).toBeDefined();
    expect(showCurrentExchange).not.toHaveBeenCalled();

    setStoreValue(inputTypeState, CONTACT);

    expect(screen.getByRole('form', { name: 'Write to Eden' })).toBeDefined();
    expect(screen.queryByRole('textbox', { name: 'Your question' })).toBeNull();
    expect(showCurrentExchange).toHaveBeenCalledOnce();
  });

  it('has nothing to write in while the conversation is only read, and a menu whose settings work', () => {
    matchQueries(MEDIA.fine);
    renderWithStore(<ChatForm />);
    setStoreValue(inputTypeState, CONTACT);

    setStoreValue(incognitoState, true);

    expect(screen.getByText('Read only: nothing is sent.')).toBeDefined();
    expect(screen.queryAllByRole('textbox')).toStrictEqual([]);
    const menu = openMenu();
    expect(document.activeElement).toBe(menu);
    act(() => {
      screen.getByRole('menuitemradio', { name: 'Light' }).click();
    });
    expect(getStoreValue(themePreferenceState)).toBe('light');

    press('Escape');
    expect(isMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(menuButton());
  });
});
