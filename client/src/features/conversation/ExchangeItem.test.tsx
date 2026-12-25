import { render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import type { AnswerMessage } from 'src/store/exchanges';

import { answerState } from 'src/store/answer';
import { messagesState } from 'src/store/messages';

import { storedQuestion, storedText } from '../../../test/helpers/textMessages';
import ExchangeItem from './ExchangeItem';

const TALL_ANSWERS = {
  Event: vi.fn(() => <p>One step</p>),
  Skills: vi.fn(() => <p>The skills</p>),
  Timeline: vi.fn(() => <p>The career</p>),
};

describe('ExchangeItem', () => {
  it('should have the name of its question when the visitor asked something', () => {
    const question = storedQuestion('question', 'Where is the harbor?');

    render(
      <Provider>
        <ExchangeItem
          exchange={{ answers: [], id: 'question', question }}
          hasStartLine={false}
          isCurrent
          tallAnswers={TALL_ANSWERS}
        />
      </Provider>,
    );

    expect(screen.getByRole('group', { name: 'You: Where is the harbor?' })).toBeDefined();
  });

  it('should name no exchange when the visitor asked nothing', () => {
    const greeting = storedText('greeting', 'Welcome to the harbor.');

    render(
      <Provider>
        <ExchangeItem
          exchange={{ answers: [greeting], id: 'greeting', question: null }}
          hasStartLine={false}
          isCurrent
          tallAnswers={TALL_ANSWERS}
        />
      </Provider>,
    );

    expect(screen.queryByRole('group')).toBeNull();
  });

  it('should have the language of the question when the page speaks another one', () => {
    const question = {
      content: { content: { text: 'Où est le port ?' }, language: 'fr', type: 'DEFAULT' },
      date: new Date('2026-12-07T10:00:00.000Z'),
      id: 'question',
      isOwn: true,
      type: 'USER_MESSAGE',
    } as const;

    render(
      <Provider>
        <ExchangeItem
          exchange={{ answers: [], id: 'question', question }}
          hasStartLine={false}
          isCurrent
          tallAnswers={TALL_ANSWERS}
        />
      </Provider>,
    );

    expect(screen.getByRole('group').lang).toBe('fr');
  });

  it('should keep the other answers when one fails to render', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React reports the error
    const BrokenSkills = () => {
      throw new Error('These skills cannot render');
    };
    const date = new Date('2026-12-07T10:00:00.000Z');
    const skills: AnswerMessage = { content: [], date, id: 'skills', isOwn: false, type: 'SKILLS' };
    const text = storedText('text', 'The harbor is open.');

    const { container } = render(
      <Provider>
        <ExchangeItem
          exchange={{ answers: [skills, text], id: 'skills', question: null }}
          hasStartLine={false}
          isCurrent
          tallAnswers={{ ...TALL_ANSWERS, Skills: BrokenSkills }}
        />
      </Provider>,
    );

    expect(container.textContent).toBe('This message cannot be displayed.Assistant: The harbor is open.');
  });

  it('should say that no answer came when it is the last exchange', () => {
    const question = storedQuestion('question', 'Where is the harbor?');
    const store = createStore();
    store.set(messagesState, [question]);
    store.set(answerState, 'missing');

    render(
      <Provider store={store}>
        <ExchangeItem
          exchange={{ answers: [], id: 'question', question }}
          hasStartLine={false}
          isCurrent
          tallAnswers={TALL_ANSWERS}
        />
      </Provider>,
    );

    expect(screen.getByText('No answer. You can ask again.')).toBeDefined();
  });

  it('should say nothing of a missing answer when it is a past exchange', () => {
    const question = storedQuestion('question', 'Where is the harbor?');
    const store = createStore();
    store.set(messagesState, [question]);
    store.set(answerState, 'missing');

    render(
      <Provider store={store}>
        <ExchangeItem
          exchange={{ answers: [], id: 'question', question }}
          hasStartLine={false}
          isCurrent={false}
          tallAnswers={TALL_ANSWERS}
        />
      </Provider>,
    );

    expect(screen.queryByText('No answer. You can ask again.')).toBeNull();
  });
});
