/** The chat follows an answer longer than the page to the start of its exchange, not to its end. */
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { notifyResize, stubResizeObserver } from '../../test/helpers/resizeObserver.ts';
import { Chat } from '../../test/helpers/scrolledChat.tsx';
import {
  end,
  EXCHANGE_ID,
  glideTo,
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

beforeEach(() => {
  stubLayout();
  stubResizeObserver();
});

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
    notifyResize(screen.getByTestId(LIST_ID));

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it.each([
    ['', START],
    [', and leaves too little text under it for the position of the page', START - 190],
  ])('goes back up with the question when the page gives the head more space%s', (_case, position) => {
    readLongAnswer();

    // a keyboard closes: the head comes back over the list, which is higher
    layout.listHeight = 900;
    list().style.scrollPaddingTop = `${String(ROOM_ABOVE + 200)}px`;
    if (position !== START) {
      layout.contentHeight = position + layout.listHeight;
      glideTo(end());
    }
    notifyResize(screen.getByTestId(LIST_ID));

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'auto', top: START - 200 }]);
  });

  it('leaves in place what a visitor reads, above the question or after it, when a new width gives it other lines', () => {
    for (const position of [START - 700, START + 300]) {
      readLongAnswer();
      wheelTo(position);
      layout.contentHeight += 500;
      layout.exchangeTop += 120;

      fireEvent(window, new Event('resize'));

      expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: position + 120 }]);
      cleanup();
    }
  });

  it('goes back to the question when a new width leaves less above it than what a visitor has read of it', () => {
    readLongAnswer();
    wheelTo(START + 40);

    // the head goes beside the text: at the same place on the page, the question would come after the exchange above it
    list().style.scrollPaddingTop = `${String(ROOM_ABOVE - 60)}px`;
    fireEvent(window, new Event('resize'));

    expect(layout.chatScrolls.at(-1)).toStrictEqual({ behavior: 'instant', top: START + 60 });
  });

  it('goes back to the question that a new width leaves lower on the page, even if the visitor has touched the text', () => {
    readLongAnswer();
    fireEvent.pointerDown(list());
    // the text got shorter, and the browser moved it, before the chat gave it the free space of the new width
    layout.contentHeight += 100;
    layout.scrollTop = START - 300;

    fireEvent(window, new Event('resize'));

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: START }]);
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

describe('useCreateContextChatScroll, during its smooth scroll to a new question', () => {
  /** Shows a question whose answer is longer than the page from its first lines. */
  function askLongQuestion(): void {
    streamAnswer();
    list().style.scrollPaddingTop = `${String(ROOM_ABOVE)}px`;
    showAnswer('Maps', 3000);
    glideTo(1600, 1700);
    layout.chatScrolls = [];
  }

  it('lets it land before it follows what came meanwhile', () => {
    askLongQuestion();
    layout.exchangeTop += 30; // a picture above it has loaded
    show([QUESTION, ANSWER, NEXT_QUESTION, message('answer2', 'Maps for')], 3100);
    expect(layout.chatScrolls).toStrictEqual([]);

    moveTo(START);

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: START + 30 }]);
  });

  it('goes back to the question when Safari lands past it, and tells the end of the scroll before its last move', () => {
    askLongQuestion();
    layout.scrollTop = START + 10;

    fireEvent(list(), new Event('scrollend'));

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: START }]);
  });

  it('lets it land when the page changes its size meanwhile', () => {
    askLongQuestion();
    layout.exchangeTop += 100;

    fireEvent(window, new Event('resize'));

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('follows the next chunk when a shorter content left it nowhere to go', () => {
    streamAnswer();
    show([QUESTION, ANSWER, NEXT_QUESTION], 2100);
    // the browser scrolls nothing, and says nothing
    layout.contentHeight = 2000;
    notifyResize(screen.getByTestId(LIST_ID));

    show([QUESTION, ANSWER, NEXT_QUESTION], 2024);

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: 2024 }]);
  });

  it('follows the next chunk after a message that a zoomed browser shows without a scroll', () => {
    streamAnswer();
    moveTo(end() - 1.67); // as near the end as Chromium can stop
    show([QUESTION, ANSWER, message('next', 'And maps')], 2000);
    expect(layout.chatScrolls).toStrictEqual([]);

    show([QUESTION, ANSWER, message('next', 'And maps for')], 2024);

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: 2024 }]);
  });

  it('does not take for a visitor what goes past a target that has moved up', () => {
    askLongQuestion();
    layout.exchangeTop -= 300;
    glideTo(1800);
    moveTo(START);

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: START - 300 }]);
  });
});

describe('useCreateContextChatScroll, on a page higher than the text', () => {
  it('starts on the last exchange, with the free space under it', () => {
    streamAnswer();
    list().style.scrollPaddingTop = `${String(ROOM_ABOVE)}px`;
    list().style.scrollPaddingBottom = '34px';

    showAnswer('Maps', 2200);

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
