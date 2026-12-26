import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import ReadOnlyBar from '.';

vi.mock('src/chat/inputFocus');

describe('ReadOnlyBar', () => {
  it('should say that nothing is sent when it takes the place of the field', () => {
    render(
      <Provider>
        <ReadOnlyBar />
      </Provider>,
    );

    expect(screen.getByText('Read only: nothing is sent.')).toBeDefined();
  });

  it('should apply a setting when the visitor chooses it in the menu', () => {
    render(
      <Provider>
        <ReadOnlyBar />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Dark' }));

    expect(screen.getByRole('menuitemradio', { checked: true, name: 'Dark' })).toBeDefined();
  });

  it('should give the focus to the button of the menu when Escape closes it', () => {
    render(
      <Provider>
        <ReadOnlyBar />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Menu' }));
  });
});
