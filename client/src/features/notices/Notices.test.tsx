import { render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { connectionPhaseState } from 'src/store/connection';
import { questionValueState } from 'src/store/input';

import Notices from './Notices';

vi.mock('src/chat/inputFocus');

describe('Notices', () => {
  it('should keep an empty line in the page when there is nothing to say', () => {
    render(
      <Provider>
        <Notices />
      </Provider>,
    );

    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('should say that the connection is lost when it is', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'lost');

    render(
      <Provider store={store}>
        <Notices />
      </Provider>,
    );

    expect(screen.getByRole('status').textContent).toBe('Connection lost. Restoring it.');
  });

  it.each([
    { length: 216, live: null, said: '40 characters left.' },
    { length: 217, live: 'off', said: '39 characters left.' },
    { length: 246, live: null, said: '10 characters left.' },
    { length: 247, live: 'off', said: '9 characters left.' },
    { length: 256, live: null, said: 'Limit reached: 256 characters.' },
  ])('should say "$said" with aria-live "$live" when the question has $length characters', ({ length, live, said }) => {
    const store = createStore();
    store.set(questionValueState, { value: 'a'.repeat(length) });

    render(
      <Provider store={store}>
        <Notices />
      </Provider>,
    );

    expect(screen.getByRole('status')).toMatchObject({ ariaLive: live, textContent: said });
  });
});
