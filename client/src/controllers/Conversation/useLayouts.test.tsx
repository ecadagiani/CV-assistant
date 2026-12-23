/** An answer that has a layout, while the code of the layouts loads, then once it is there or has failed to come. */
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ChatMessage } from '../../store/messages.ts';

import { SKILL_DECK } from '../../../test/helpers/skillDeck.ts';
import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { RESPONSE_TYPE } from '../../constants/index.ts';
import { messagesState } from '../../store/messages.ts';
import Conversation from './index.tsx';

const SKILLS: ChatMessage = {
  content: SKILL_DECK,
  date: new Date(2026, 11, 7),
  id: 'skills',
  isOwn: false,
  type: RESPONSE_TYPE.SKILLS,
};

function showSkills() {
  const { container } = renderWithStore(<Conversation currentExchangeRef={null} ref={null} slotRef={null} />);
  setStoreValue(messagesState, [SKILLS]);
  return { cells: () => [...container.querySelectorAll('[aria-hidden="true"] > i')] };
}

afterEach(() => {
  vi.doUnmock('./layouts.ts');
});

describe('an answer that has a layout', () => {
  it('waits for its code with cells in its place', async () => {
    const { cells } = showSkills();
    expect(cells()).toHaveLength(5);

    expect(await screen.findByRole('region', { name: 'Skills' })).toBeDefined();
    expect(screen.queryByText('This message cannot be displayed.')).toBeNull();
  });

  it('says that it cannot be displayed when its code does not come', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.doMock('./layouts.ts', () => {
      throw new Error('The network is down');
    });
    const { cells } = showSkills();

    expect(await screen.findByText('This message cannot be displayed.')).toBeDefined();
    expect(cells()).toHaveLength(0);
    expect(consoleError).toHaveBeenCalledOnce();
  });
});
