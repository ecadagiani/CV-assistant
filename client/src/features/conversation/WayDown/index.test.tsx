import { render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { currentInputState } from 'src/store/input';

import WayDown from '.';

vi.mock('src/chat/inputFocus');

describe('WayDown', () => {
  it('should lead to the latest answer when the visitor has already seen it', () => {
    render(
      <Provider>
        <WayDown hasUnseenAnswer={false} onPress={vi.fn()} />
      </Provider>,
    );

    expect(screen.getByRole('button', { name: 'Latest answer' })).toBeDefined();
  });

  it('should say that an answer came when the visitor has not seen it', () => {
    render(
      <Provider>
        <WayDown hasUnseenAnswer onPress={vi.fn()} />
      </Provider>,
    );

    expect(screen.getByRole('button', { name: 'New answer' })).toBeDefined();
  });

  it('should leave the page to the contact form when it is open', () => {
    const store = createStore();
    store.set(currentInputState, { data: {}, type: 'CONTACT_SIMPLE' });

    render(
      <Provider store={store}>
        <WayDown hasUnseenAnswer onPress={vi.fn()} />
      </Provider>,
    );

    expect(screen.queryByRole('button')).toBeNull();
  });
});
