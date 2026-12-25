import { act, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it } from 'vitest';

import i18n from 'src/i18n';
import { headlineState } from 'src/store/headline';

import Welcome from '.';

describe('Welcome', () => {
  it('should show the name when the server has not answered yet', () => {
    render(
      <Provider>
        <Welcome />
      </Provider>,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Eden Cadagiani' })).toBeDefined();
  });

  it('should show the headline in French when the page speaks it', async () => {
    const store = createStore();
    store.set(headlineState, { en: 'Developer of maps.', fr: 'Développe des cartes.' });
    render(
      <Provider store={store}>
        <Welcome />
      </Provider>,
    );

    await act(() => i18n.changeLanguage('fr'));

    expect(screen.getByText('Développe des cartes.')).toBeDefined();
  });

  it('should give each line its own paragraph when the headline has two', () => {
    const store = createStore();
    store.set(headlineState, 'Developer of maps.\nIn a harbor.');

    render(
      <Provider store={store}>
        <Welcome />
      </Provider>,
    );

    expect(screen.getAllByRole('paragraph').map(({ textContent }) => textContent)).toStrictEqual([
      'Developer of maps.',
      'In a harbor.',
    ]);
  });

  it('should leave no line of the last language when two of them were the same', async () => {
    const store = createStore();
    store.set(headlineState, { en: 'Maps.\nMaps.', fr: 'Cartes.' });
    render(
      <Provider store={store}>
        <Welcome />
      </Provider>,
    );

    await act(() => i18n.changeLanguage('fr'));

    expect(screen.getAllByRole('paragraph').map(({ textContent }) => textContent)).toStrictEqual(['Cartes.']);
  });
});
