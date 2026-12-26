import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import i18n from 'src/i18n';
import { emitSendUserMessage } from 'src/services/socket';
import { answerState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { currentInputState } from 'src/store/input';
import { waitingMessageState } from 'src/store/messages';
import { suggestedRepliesState } from 'src/store/suggestedReplies';
import { isReadOnlyState } from 'src/store/urlFlags';

import SuggestedReplies from '.';

vi.mock('src/chat/inputFocus', () => ({
  useFocusAfterPress: () => (press: () => void) => {
    press();
  },
}));
vi.mock('src/services/socket');

describe('SuggestedReplies', () => {
  it('should show a short label when the payload has one', () => {
    const store = createStore();
    store.set(suggestedRepliesState, [{ id: 'button-1', payload: 'skills', text: 'What are the skills of Alex?' }]);

    render(
      <Provider store={store}>
        <SuggestedReplies />
      </Provider>,
    );

    expect(screen.getByRole('button').textContent).toBe('Skills');
  });

  it('should show the text of the server when the payload has no label', () => {
    const store = createStore();
    store.set(suggestedRepliesState, [
      { id: 'button-1', payload: 'boats', text: { en: 'And the boats?', fr: 'Et les bateaux ?' } },
    ]);

    render(
      <Provider store={store}>
        <SuggestedReplies />
      </Provider>,
    );

    expect(screen.getByRole('button').textContent).toBe('And the boats?');
  });

  it.each([
    { payload: 'boats', shown: 'Et les bateaux ?' },
    { payload: 'skills', shown: 'Compétences' },
  ])('should say "$shown" when the page speaks French and the payload is "$payload"', async ({ payload, shown }) => {
    const store = createStore();
    store.set(suggestedRepliesState, [
      { id: 'button-1', payload, text: { en: 'And the boats?', fr: 'Et les bateaux ?' } },
    ]);
    await i18n.changeLanguage('fr');

    render(
      <Provider store={store}>
        <SuggestedReplies />
      </Provider>,
    );

    expect(screen.getByRole('button').textContent).toBe(shown);
  });

  it('should send the whole text of the server, not its label, when the visitor presses a reply', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(suggestedRepliesState, [{ id: 'button-1', payload: 'skills', text: 'What are the skills of Alex?' }]);
    render(
      <Provider store={store}>
        <SuggestedReplies />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Skills' }));

    expect(emitSendUserMessage).toHaveBeenCalledExactlyOnceWith({
      content: { payload: 'skills', text: 'What are the skills of Alex?' },
      language: 'en',
      type: 'DEFAULT',
    });
  });

  it('should send the text alone when the reply has no payload', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(suggestedRepliesState, [{ id: 'button-1', text: 'What did Alex do before?' }]);
    render(
      <Provider store={store}>
        <SuggestedReplies />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button'));

    expect(emitSendUserMessage).toHaveBeenCalledExactlyOnceWith({
      content: { text: 'What did Alex do before?' },
      language: 'en',
      type: 'DEFAULT',
    });
  });

  it('should send nothing, even later, when the connection is lost', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'lost');
    store.set(suggestedRepliesState, [{ id: 'button-1', payload: 'skills', text: 'What are the skills of Alex?' }]);
    render(
      <Provider store={store}>
        <SuggestedReplies />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Skills' }));

    expect(store.get(waitingMessageState)).toBeNull();
  });

  it('should say that a reply is disabled when the connection is lost', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'lost');
    store.set(suggestedRepliesState, [{ id: 'button-1', payload: 'skills', text: 'What are the skills of Alex?' }]);

    render(
      <Provider store={store}>
        <SuggestedReplies />
      </Provider>,
    );

    expect(screen.getByRole('button').getAttribute('aria-disabled')).toBe('true');
  });

  it('should leave a reply in reach of the keyboard when the connection is lost', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'lost');
    store.set(suggestedRepliesState, [{ id: 'button-1', payload: 'skills', text: 'What are the skills of Alex?' }]);

    render(
      <Provider store={store}>
        <SuggestedReplies />
      </Provider>,
    );

    expect(screen.getByRole('button')).toHaveProperty('disabled', false);
  });

  it('should give nothing to press when an answer is on its way', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(answerState, 'pending');
    store.set(suggestedRepliesState, [{ id: 'button-1', payload: 'skills', text: 'What are the skills of Alex?' }]);

    render(
      <Provider store={store}>
        <SuggestedReplies />
      </Provider>,
    );

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('should leave the page when the contact form is open', () => {
    const store = createStore();
    store.set(currentInputState, { data: {}, type: 'CONTACT_SIMPLE' });
    store.set(suggestedRepliesState, [{ id: 'button-1', payload: 'skills', text: 'What are the skills of Alex?' }]);

    const { container } = render(
      <Provider store={store}>
        <SuggestedReplies />
      </Provider>,
    );

    expect(container.childElementCount).toBe(0);
  });

  it('should leave the page when the conversation is read-only', () => {
    const store = createStore();
    store.set(isReadOnlyState, true);
    store.set(suggestedRepliesState, [{ id: 'button-1', payload: 'skills', text: 'What are the skills of Alex?' }]);

    const { container } = render(
      <Provider store={store}>
        <SuggestedReplies />
      </Provider>,
    );

    expect(container.childElementCount).toBe(0);
  });
});
