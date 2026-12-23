/** The chat follows an answer longer than the page to the start of its exchange, not to its end. */
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Chat } from '../../test/helpers/scrolledChat.tsx';
import {
  end,
  layout,
  LIST_ID,
  message,
  moveTo,
  question,
  show,
  stubLayout,
  wheelTo,
} from '../../test/helpers/scrolledList.ts';
import { renderWithStore } from '../../test/helpers/store.tsx';
import { ANSWER, QUESTION, streamAnswer } from '../../test/helpers/streamedAnswer.tsx';

/** What the head and the top line cover at the top of the list. */
const ROOM_ABOVE = 80;
const NEXT_QUESTION = question('question2', 'And then?');
/** Where the exchange of the next question starts, and the position that shows it there. */
const EXCHANGE_TOP = 2020;
const START = EXCHANGE_TOP - ROOM_ABOVE;

const list = () => screen.getByTestId(LIST_ID);

/** Shows the next question and its answer, in a content of this height. */
function showAnswer(text: string, height: number): void {
  layout.exchangeTop = EXCHANGE_TOP;
  show([QUESTION, ANSWER, NEXT_QUESTION, message('answer2', text)], height);
}

/** Lets the chat reach the start of an answer that no longer fits in the page. */
function readLongAnswer(): void {
  streamAnswer();
  list().style.scrollPaddingTop = `${String(ROOM_ABOVE)}px`;
  showAnswer('Maps', 3000);
  moveTo(START);
  layout.chatScrolls = [];
}

beforeEach(stubLayout);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useCreateContextChatScroll, with an answer longer than the page', () => {
  it('goes up with the text until its question reaches the top, then lets it grow under the page', () => {
    streamAnswer();
    list().style.scrollPaddingTop = `${String(ROOM_ABOVE)}px`;

    showAnswer('Maps', 2200);
    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'auto', top: START }]);
    // the browser stops at the end, which is above the start of the exchange
    moveTo(end());
    showAnswer('Maps for', 3000);
    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: START }]);

    moveTo(START);
    showAnswer('Maps for boats', 4000);
    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('never pulls back a visitor who reads the rest of the answer', () => {
    readLongAnswer();
    wheelTo(START + 300);

    showAnswer('Maps for', 3100);
    fireEvent.click(screen.getByRole('button', { name: 'Show the replies' }));

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('leaves a visitor who scrolls up above the question, until they are back at it', () => {
    readLongAnswer();
    wheelTo(START - 60);
    layout.exchangeTop = EXCHANGE_TOP + 40; // a picture above it has loaded
    show([QUESTION, ANSWER, NEXT_QUESTION, message('answer2', 'Maps for')], 3100);
    expect(layout.chatScrolls).toStrictEqual([]);

    moveTo(START + 39);
    layout.exchangeTop = EXCHANGE_TOP + 80;
    show([QUESTION, ANSWER, NEXT_QUESTION, message('answer2', 'Maps for boats')], 3200);
    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: START + 80 }]);
  });

  it('goes back up to the question when something asks for the last answer', () => {
    readLongAnswer();
    wheelTo(end());

    fireEvent.click(screen.getByRole('button', { name: 'Scroll' }));

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'auto', top: START }]);
  });

  it('shows a layout from its question', () => {
    readLongAnswer();
    show([QUESTION, ANSWER, NEXT_QUESTION], 2100);
    moveTo(end());

    showAnswer('The timeline', 5000);

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'auto', top: START }]);
  });
});

describe('useCreateContextChatScroll, on a page higher than the text', () => {
  it('starts on the last exchange, with the free room under it', () => {
    streamAnswer();
    list().style.scrollPaddingTop = `${String(ROOM_ABOVE)}px`;
    list().style.scrollPaddingBottom = '34px';

    showAnswer('Maps', 2200);

    // 600 px of list, less what is covered above and free under, less the 180 px of the exchange
    expect(list().style.getPropertyValue('--free-room')).toBe('306px');
  });

  it('stays at its top until the first question', () => {
    renderWithStore(<Chat />);

    show([message('greeting', 'Hello')], 900);

    expect(layout.chatScrolls).toStrictEqual([]);
  });
});
