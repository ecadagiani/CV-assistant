import { render } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { answerState } from 'src/store/answer';
import { messagesState } from 'src/store/messages';

import { storedQuestion } from '../../../test/helpers/textMessages';
import AnswerStatus from './AnswerStatus';

vi.mock('src/ui/Waiting', () => ({ default: () => 'Five cells' }));

describe('AnswerStatus', () => {
  it.each([
    { answer: 'pending', shown: 'Five cells' },
    { answer: 'missing', shown: 'No answer. You can ask again.' },
    { answer: 'none', shown: '' },
  ] as const)('should show "$shown" when the answer to the last question is $answer', ({ answer, shown }) => {
    const store = createStore();
    store.set(messagesState, [storedQuestion('question', 'Where is the harbor?')]);
    store.set(answerState, answer);

    const { container } = render(
      <Provider store={store}>
        <AnswerStatus />
      </Provider>,
    );

    expect(container.textContent).toBe(shown);
  });
});
