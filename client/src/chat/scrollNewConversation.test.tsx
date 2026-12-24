/** The chat shows the welcome of a conversation from its top, and one that has questions from its last answer. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Chat } from '../../test/helpers/scrolledChat.tsx';
import { end, layout, message, moveTo, question, show, stubLayout, wheelTo } from '../../test/helpers/scrolledList.ts';
import { renderWithStore } from '../../test/helpers/store.tsx';
import { ANSWER, QUESTION, streamAnswer } from '../../test/helpers/streamedAnswer.tsx';

const GREETING = message('greeting', 'Hello');

beforeEach(stubLayout);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useCreateContextChatScroll, when the conversation changes', () => {
  it('stays at its top until the first question', () => {
    renderWithStore(<Chat />);

    show([GREETING], 900);

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('goes back to its top for a visitor who read above and restarts, before the server answers and after', () => {
    streamAnswer();
    wheelTo(end() - 60);
    layout.scrollTop = 200; // the end of the title alone: the browser stops there

    show([], 800);
    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'auto', top: 0 }]);

    show([GREETING], 900);
    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'auto', top: 0 }]);
  });

  it('scrolls to the question that opens a conversation without a welcome', () => {
    streamAnswer();
    wheelTo(0);
    show([], 600);

    show([question('question2', 'Hello?')], 700);

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'auto', top: 700 }]);
  });

  it('shows at once the last answer to a visitor who scrolled the welcome, then takes their conversation back', () => {
    renderWithStore(<Chat />);
    show([GREETING], 900);
    wheelTo(200);

    show(
      [QUESTION, ANSWER].map((past) => ({ ...past, isPast: true })),
      2000,
    );

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: 2000 }]);
  });

  it('does not take a move of the browser for one of a visitor who scrolled the welcome', () => {
    renderWithStore(<Chat />);
    show([GREETING], 900);
    wheelTo(200);
    show([{ ...QUESTION, isPast: true }], 2000);
    layout.chatScrolls = [];

    // a timeline above the last question gets its height, and Safari goes too far to hold the question in place
    layout.exchangeTop = 1500;
    layout.contentHeight = 3000;
    moveTo(1540);

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: 1500 }]);
  });
});
