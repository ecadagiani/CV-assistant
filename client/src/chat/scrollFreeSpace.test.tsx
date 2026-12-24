/** The free space under a text shorter than the page, which lets the conversation start right under the head. */
import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { stubResizeObserver } from '../../test/helpers/resizeObserver.ts';
import { Chat } from '../../test/helpers/scrolledChat.tsx';
import { EXCHANGE_ID, layout, LIST_ID, message, question, show, stubLayout } from '../../test/helpers/scrolledList.ts';
import { renderWithStore } from '../../test/helpers/store.tsx';
import { ANSWER, QUESTION, streamAnswer } from '../../test/helpers/streamedAnswer.tsx';

/** What the head and the top line cover at the top of the list. */
const ROOM_ABOVE = 80;
const NEXT_QUESTION = question('question2', 'And then?');

const list = () => screen.getByTestId(LIST_ID);

beforeEach(() => {
  stubLayout();
  stubResizeObserver();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useCreateContextChatScroll, on a page higher than the text', () => {
  it('starts on the last exchange, with the free space under it', () => {
    streamAnswer();
    list().style.scrollPaddingTop = `${String(ROOM_ABOVE)}px`;
    list().style.scrollPaddingBottom = '34px';

    layout.exchangeTop = 2020;
    show([QUESTION, ANSWER, NEXT_QUESTION, message('answer2', 'Maps')], 2200);

    // 600 px of list, less what is covered above and free under, less the 180 px of the exchange
    expect(list().style.getPropertyValue('--free-space')).toBe('306px');
  });

  it('starts on the oldest exchange that fits for a visitor who comes back, until they ask something', () => {
    renderWithStore(<Chat />);
    list().style.scrollPaddingTop = `${String(ROOM_ABOVE)}px`;
    // the exchange before the last one: the fake layout gives it the top of the conversation
    screen.getByTestId(EXCHANGE_ID).before(document.createElement('section'));
    layout.exchangeTop = 300;
    const history = [QUESTION, ANSWER, NEXT_QUESTION].map((past) => ({ ...past, isPast: true }));

    show(history, 400);
    expect(list().style.getPropertyValue('--free-space')).toBe('120px');

    show([...history, question('question3', 'Where?')], 400);
    expect(list().style.getPropertyValue('--free-space')).toBe('420px');
  });
});
