import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ChatMessage } from '../../store/messages.ts';

import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { RESPONSE_TYPE } from '../../constants/index.ts';
import { incognitoState } from '../../store/chat.ts';
import { connectionPhaseState, isOpeningSlowState } from '../../store/connection.ts';
import { messagesState } from '../../store/messages.ts';
import { useCanHeadLoad } from './useCanHeadLoad.ts';

const GREETING: ChatMessage = {
  content: 'Hello',
  date: new Date('2026-12-07T10:00:00.000Z'),
  id: 'greeting',
  isOwn: false,
  type: RESPONSE_TYPE.TEXT_RESPONSE,
};

function Answer() {
  return <output>{useCanHeadLoad() ? 'yes' : 'not yet'}</output>;
}
const answer = () => screen.getByRole('status').textContent;

function connect() {
  setStoreValue(connectionPhaseState, 'open');
}

describe('useCanHeadLoad', () => {
  it('waits for the greeting, which comes after the connection', () => {
    renderWithStore(<Answer />);
    expect(answer()).toBe('not yet');

    connect();
    expect(answer()).toBe('not yet');

    setStoreValue(messagesState, [GREETING]);
    expect(answer()).toBe('yes');
  });

  it('remembers the first text when a restart empties the page', () => {
    renderWithStore(<Answer />);
    connect();
    setStoreValue(messagesState, [GREETING]);

    setStoreValue(messagesState, []);
    setStoreValue(connectionPhaseState, 'starting');

    expect(answer()).toBe('yes');
  });

  it.each([
    ['the conversation does not open', connectionPhaseState, 'failed'],
    ['the connection is lost', connectionPhaseState, 'lost'],
    ['the server is slow', isOpeningSlowState, true],
  ])('waits no more when %s', (_reason, state, value) => {
    renderWithStore(<Answer />);
    setStoreValue(connectionPhaseState, 'starting');
    setStoreValue(state, value);

    expect(answer()).toBe('yes');
  });

  it('waits for no greeting where the visitor only reads', () => {
    renderWithStore(<Answer />);
    setStoreValue(connectionPhaseState, 'starting');
    setStoreValue(incognitoState, true);
    expect(answer()).toBe('not yet');

    connect();
    expect(answer()).toBe('yes');
  });
});
