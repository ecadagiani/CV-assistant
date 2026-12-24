import { act, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { OWNER_NAME } from 'src/constants';
import Conversation from 'src/features/conversation/Conversation';
import i18n from 'src/i18n';
import { connectionPhaseState } from 'src/store/connection';
import { headlineState } from 'src/store/headline';
import { conversationIdState } from 'src/store/identity';
import { messagesState } from 'src/store/messages';

import { question } from '../../test/helpers/scrolledList';
import { renderWithStore, setStoreValue } from '../../test/helpers/store';
import { storedText } from '../../test/helpers/textMessages';
import TopBar from './TopBar';

const GREETING = storedText('greeting', 'Hello, I am the assistant of Alex Martin.');

/** Where the only title of the page stands: in the welcome, or in the line over the conversation. */
const titlePlace = () =>
  screen.getByRole('heading', { level: 1, name: OWNER_NAME }).closest('header') ? 'top line' : 'welcome';

beforeEach(() => {
  renderWithStore(
    <>
      <TopBar />
      <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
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
