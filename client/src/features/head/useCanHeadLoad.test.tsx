import { act, renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it } from 'vitest';

import { connectionPhaseState, isOpeningSlowState } from 'src/store/connection';
import { messagesState } from 'src/store/messages';
import { isReadOnlyState } from 'src/store/urlFlags';

import { storedText } from '../../../test/helpers/textMessages';
import { useCanHeadLoad } from './useCanHeadLoad';

describe('useCanHeadLoad', () => {
  it.each([
    { canLoad: false, isReadOnly: false, phase: 'starting', reason: 'the conversation opens' },
    { canLoad: false, isReadOnly: false, phase: 'open', reason: 'the greeting is on its way' },
    { canLoad: false, isReadOnly: true, phase: 'starting', reason: 'the messages to read are on their way' },
    { canLoad: true, isReadOnly: true, phase: 'open', reason: 'nobody greets a visitor who only reads' },
    { canLoad: true, isReadOnly: false, phase: 'failed', reason: 'the conversation does not open' },
    { canLoad: true, isReadOnly: false, phase: 'lost', reason: 'the connection is lost' },
  ] as const)('should be $canLoad when $reason', ({ canLoad, isReadOnly, phase }) => {
    const store = createStore();
    store.set(connectionPhaseState, phase);
    store.set(isReadOnlyState, isReadOnly);

    const { result } = renderHook(useCanHeadLoad, {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(result.current).toBe(canLoad);
  });

  it('should be true when the server is slow', () => {
    const store = createStore();
    store.set(isOpeningSlowState, true);

    const { result } = renderHook(useCanHeadLoad, {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(result.current).toBe(true);
  });

  it('should be true when the first text is there', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(messagesState, [storedText('greeting', 'Hello')]);

    const { result } = renderHook(useCanHeadLoad, {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(result.current).toBe(true);
  });

  it('should stay true when a restart empties the page', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(messagesState, [storedText('greeting', 'Hello')]);
    const { result } = renderHook(useCanHeadLoad, {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    act(() => {
      store.set(messagesState, []);
      store.set(connectionPhaseState, 'starting');
    });

    expect(result.current).toBe(true);
  });
});
