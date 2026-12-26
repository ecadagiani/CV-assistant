import { act, fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { Profiler } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { emitSendUserMessage } from 'src/services/socket';
import { answerState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { questionValueState } from 'src/store/input';
import { addMessageAction, messagesState } from 'src/store/messages';
import { currentNoticeState } from 'src/store/notices';

import MessageForm from '.';
import { storedLlmText, storedQuestion } from '../../../../test/helpers/textMessages';

vi.mock('src/chat/inputFocus', () => ({ useFocusAfterPress: vi.fn(), useRegisterChatInputFocus: () => vi.fn() }));
vi.mock('src/services/socket');

describe('MessageForm', () => {
  it('should send the question without its outer spaces when the visitor presses Enter', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Your question' }), {
      target: { value: '  What does Alex do?  ' },
    });

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });

    expect(emitSendUserMessage).toHaveBeenCalledExactlyOnceWith({
      content: { payload: '', text: 'What does Alex do?' },
      language: 'en',
      type: 'DEFAULT',
    });
  });

  it('should send the question when the visitor presses Send', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(questionValueState, { value: 'What does Alex do?' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(emitSendUserMessage).toHaveBeenCalledOnce();
  });

  it('should send the payload of the link that filled the field when the visitor keeps its text', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(questionValueState, { payload: 'skills', value: 'What are the skills of Alex?' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(emitSendUserMessage).toHaveBeenCalledWith(
      expect.objectContaining({ content: { payload: 'skills', text: 'What are the skills of Alex?' } }),
    );
  });

  it('should empty the field when the question leaves', () => {
    const store = createStore();
    store.set(questionValueState, { value: 'What does Alex do?' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(screen.getByRole('textbox')).toHaveProperty('value', '');
  });

  it.each([
    { answer: 'none', question: { value: '   ' } },
    { answer: 'none', question: { isCommand: true, value: '/theme' } },
    { answer: 'pending', question: { value: 'And before?' } },
  ] as const)(
    'should send nothing when the text is "$question.value" and the answer $answer',
    ({ answer, question }) => {
      const store = createStore();
      store.set(connectionPhaseState, 'open');
      store.set(answerState, answer);
      store.set(questionValueState, question);
      render(
        <Provider store={store}>
          <MessageForm />
        </Provider>,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Send' }));

      expect(emitSendUserMessage).not.toHaveBeenCalled();
    },
  );

  it('should keep the text when the visitor sends it during an answer', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(answerState, 'pending');
    store.set(questionValueState, { value: 'And before?' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });

    expect(screen.getByRole('textbox')).toHaveProperty('value', 'And before?');
  });

  it('should have the page say that the text is kept when the visitor sends it during an answer', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(messagesState, [storedQuestion('question', 'What does Alex do?')]);
    store.set(answerState, 'pending');
    store.set(questionValueState, { value: 'And before?' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });

    expect(store.get(currentNoticeState)).toStrictEqual({ type: 'textKept' });
  });

  it('should cut the text when it goes past 256 characters', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'a'.repeat(257) } });

    expect(screen.getByRole('textbox')).toHaveProperty('value', 'a'.repeat(256));
  });

  it('should not render again when a word is added to the answer that is being written', () => {
    const store = createStore();
    store.set(messagesState, [storedLlmText('answer', 'Alex')]);
    const onRender = vi.fn();
    render(
      <Provider store={store}>
        <Profiler id="form" onRender={onRender}>
          <MessageForm />
        </Profiler>
      </Provider>,
    );

    act(() => {
      store.set(addMessageAction, storedLlmText('answer', 'Alex draws'));
    });

    expect(onRender).toHaveBeenCalledOnce();
  });
});
