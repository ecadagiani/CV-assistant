import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { connectionPhaseState, isOpeningSlowState } from 'src/store/connection';
import { messagesState } from 'src/store/messages';
import { isReadOnlyState } from 'src/store/urlFlags';

import { renderWithStore, setStoreValue } from '../../../test/helpers/store';
import { storedText } from '../../../test/helpers/textMessages';
import { useCanHeadLoad } from './useCanHeadLoad';

const GREETING = storedText('greeting', 'Hello');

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
    setStoreValue(isReadOnlyState, true);
    expect(answer()).toBe('not yet');

    connect();
    expect(answer()).toBe('yes');
  });
});
