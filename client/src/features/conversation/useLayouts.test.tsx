/** An answer that has a layout, while the code of the layouts loads, then once it is there or has failed to come. */
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ChatMessage } from 'src/store/messages';

import { RESPONSE_TYPE } from 'src/constants';
import { connectionPhaseState } from 'src/store/connection';
import { messagesState } from 'src/store/messages';

import { SKILL_DECK } from '../../../test/helpers/skillDeck';
import { renderWithStore, setStoreValue } from '../../../test/helpers/store';
import Conversation from './Conversation';

const SKILLS: ChatMessage = {
  content: SKILL_DECK,
  date: new Date(2026, 11, 7),
  id: 'skills',
  isOwn: false,
  type: RESPONSE_TYPE.SKILLS,
};

function showSkills(options?: Parameters<typeof renderWithStore>[1]) {
  const { container } = renderWithStore(
    <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />,
    options,
  );
  setStoreValue(messagesState, [SKILLS]);
  return { cells: () => [...container.querySelectorAll('[aria-hidden="true"] > i')] };
}

/** The code of the layouts does not come. */
function failLayouts() {
  vi.doMock('./layouts', () => {
    throw new Error('The network is down');
  });
  return vi.spyOn(console, 'error').mockImplementation(() => undefined);
}

afterEach(() => {
  vi.doUnmock('./layouts');
  vi.resetModules();
});

describe('an answer that has a layout', () => {
  it('waits for its code with cells in its place', async () => {
    const { cells } = showSkills();
    expect(cells()).toHaveLength(5);

    expect(await screen.findByRole('region', { name: 'Skills' })).toBeDefined();
    expect(screen.queryByText('This message cannot be displayed.')).toBeNull();
  });

  it('says that it cannot be displayed when its code does not come, and how to get it', async () => {
    const consoleError = failLayouts();
    const { cells } = showSkills();

    expect(await screen.findByText('This message cannot be displayed.')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Reload the page' })).toBeDefined();
    expect(cells()).toHaveLength(0);
    expect(consoleError).toHaveBeenCalledOnce();
  });

  it('asks for its code again when the connection comes back', async () => {
    failLayouts();
    showSkills({ isConnected: false });
    expect(await screen.findByText('This message cannot be displayed.')).toBeDefined();

    vi.doUnmock('./layouts');
    setStoreValue(connectionPhaseState, 'open');

    expect(await screen.findByRole('region', { name: 'Skills' })).toBeDefined();
    expect(screen.queryByText('This message cannot be displayed.')).toBeNull();
  });
});
