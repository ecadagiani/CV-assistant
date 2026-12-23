import { act, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { question } from '../../../test/helpers/scrolledList.ts';
import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { RESPONSE_TYPE, RESUME_NAME } from '../../constants/index.ts';
import i18n from '../../i18n/index.ts';
import { conversationIdState } from '../../store/chat.ts';
import { connectionPhaseState } from '../../store/connection.ts';
import { headlineState } from '../../store/headline.ts';
import { messagesState } from '../../store/messages.ts';
import TopBar from '../TopBar/index.tsx';
import Conversation from './index.tsx';

const GREETING = {
  content: 'Hello, I am the assistant of Alex Martin.',
  date: new Date(2026, 11, 7),
  id: 'greeting',
  isOwn: false,
  type: RESPONSE_TYPE.TEXT_RESPONSE,
};

/** Where the only title of the page stands: in the welcome, or in the line over the conversation. */
const titlePlace = () =>
  screen.getByRole('heading', { level: 1, name: RESUME_NAME }).closest('header') ? 'top line' : 'welcome';

beforeEach(() => {
  renderWithStore(
    <>
      <TopBar />
      <Conversation currentExchangeRef={null} ref={null} slotRef={null} />
    </>,
  );
  setStoreValue(connectionPhaseState, 'starting');
});

describe('Conversation on arrival', () => {
  it('shows the title before the server answers, then the lines under the name in the language of the page', async () => {
    expect(titlePlace()).toBe('welcome');

    setStoreValue(headlineState, { en: 'Developer of maps.\nIn a harbor.', fr: 'Développe des cartes.' });
    expect(screen.queryByText('Developer of maps.')).not.toBeNull();
    expect(screen.queryByText('In a harbor.')).not.toBeNull();

    await act(() => i18n.changeLanguage('fr'));
    expect(screen.queryByText('Développe des cartes.')).not.toBeNull();
  });

  it('moves the name to the top line with the first question', () => {
    setStoreValue(messagesState, [GREETING]);
    expect(titlePlace()).toBe('welcome');

    setStoreValue(messagesState, [GREETING, question('q1', 'What did Alex build?')]);

    expect(titlePlace()).toBe('top line');
    expect(screen.queryByText(GREETING.content)).not.toBeNull();
  });

  it('shows no welcome to a visitor who comes back, until the server says that they had asked nothing', () => {
    setStoreValue(conversationIdState, 'conversation-1');
    expect(titlePlace()).toBe('top line');

    setStoreValue(connectionPhaseState, 'joining');
    expect(titlePlace()).toBe('welcome');
  });
});
