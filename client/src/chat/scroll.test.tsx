/** The chat follows its end until the visitor scrolls up. */
import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ChatMessage } from '../store/messages.ts';

import { end, layout, LIST_ID, moveTo, stubLayout, wheelTo } from '../../test/helpers/scrolledList.ts';
import { renderWithStore, setStoreValue } from '../../test/helpers/store.tsx';
import { RESPONSE_TYPE } from '../constants/index.ts';
import { messagesState } from '../store/messages.ts';
import { ScrollChatContext, useCreateContextChatScroll, useScrollChatToBottom } from './scroll.ts';

const message = (id: string, content: string, isOwn = false): ChatMessage => ({
  content,
  date: new Date(2026, 11, 7),
  id,
  isOwn,
  type: RESPONSE_TYPE.TEXT_RESPONSE,
});
const QUESTION = message('question', 'What is the career of Alex?', true);
const ANSWER = message('answer', 'Alex built');

function ScrollButton() {
  const scrollChatToBottom = useScrollChatToBottom();
  return (
    <button
      onClick={() => {
        scrollChatToBottom();
      }}
      type="button"
    >
      Scroll
    </button>
  );
}

function Chat() {
  const [bottomHeight, setBottomHeight] = useState(50);
  const { messageListRef, scrollChatContextValue } = useCreateContextChatScroll(bottomHeight);
  return (
    <ScrollChatContext value={scrollChatContextValue}>
      <div data-testid={LIST_ID} ref={messageListRef} />
      <ScrollButton />
      <button
        onClick={() => {
          setBottomHeight(100);
        }}
        type="button"
      >
        Show the replies
      </button>
    </ScrollChatContext>
  );
}

/** Shows these messages, in a content of this height. */
function show(messages: ChatMessage[], height: number) {
  layout.contentHeight = height;
  layout.chatScrolls = [];
  setStoreValue(messagesState, messages);
}

/** A conversation at its end, whose answer streams. */
function streamAnswer() {
  renderWithStore(<Chat />);
  show([QUESTION, ANSWER], 2000);
  moveTo(end());
  layout.chatScrolls = [];
}

beforeEach(stubLayout);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useCreateContextChatScroll', () => {
  it('scrolls at once to the next lines of a streamed answer, and smoothly to a new message', () => {
    streamAnswer();
    show([QUESTION, message('answer', 'Alex built robots')], 2024);
    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: 2024 }]);

    moveTo(end());
    show([QUESTION, ANSWER, message('next', 'And maps')], 2100);
    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'auto', top: 2100 }]);
  });

  it('leaves a visitor who scrolled up where they read', () => {
    streamAnswer();
    wheelTo(end() - 60);

    // the next chunk, a new message, the replies
    show([QUESTION, message('answer', 'Alex built robots')], 2024);
    expect(layout.chatScrolls).toStrictEqual([]);
    show([QUESTION, ANSWER, message('next', 'And maps')], 2100);
    expect(layout.chatScrolls).toStrictEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Show the replies' }));
    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('adds up the short moves of a slow scroll up', () => {
    streamAnswer();
    wheelTo(...Array.from({ length: 10 }, (_, index) => end() - index));

    show([QUESTION, message('answer', 'Alex built robots')], 2024);

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('leaves a visitor whose last scroll has not sent its event yet when the next chunk comes', () => {
    streamAnswer();
    show([QUESTION, message('answer', 'Alex built robots')], 2024);
    moveTo(end());
    layout.scrollTop = end() - 60;

    show([QUESTION, message('answer', 'Alex built robots for')], 2048);

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('leaves a visitor who jumps to the start just after the replies left', () => {
    streamAnswer();
    layout.contentHeight = 1950;
    layout.scrollTop = end();
    fireEvent.click(screen.getByRole('button', { name: 'Show the replies' }));
    wheelTo(0);

    show([QUESTION, message('answer', 'Alex built robots')], 1974);

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('follows the end again only once the visitor is back at it', () => {
    streamAnswer();
    wheelTo(0, end() - 20);
    show([QUESTION, message('answer', 'Alex built robots')], 2024);
    expect(layout.chatScrolls).toStrictEqual([]);

    moveTo(end());
    show([QUESTION, message('answer', 'Alex built robots for')], 2048);
    expect(layout.chatScrolls).toHaveLength(1);
  });

  it.each(['wheel', 'touchMove', 'pointerDown', 'keyDown'] as const)(
    'leaves a visitor who scrolls by a %s',
    (event) => {
      streamAnswer();
      // the keys go to the body after a click in the list. A drag of the scrollbar starts with a pointerdown on the list
      fireEvent[event](event === 'keyDown' ? document.body : screen.getByTestId(LIST_ID));
      moveTo(end() - 60);

      show([QUESTION, message('answer', 'Alex built robots')], 2024);

      expect(layout.chatScrolls).toStrictEqual([]);
    },
  );

  it('shows the replies under the end that it follows', () => {
    streamAnswer();

    fireEvent.click(screen.getByRole('button', { name: 'Show the replies' }));

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'auto', top: 2000 }]);
  });

  it('scrolls to the message that the visitor sends, and to a new conversation', () => {
    streamAnswer();
    wheelTo(0);
    show([QUESTION, ANSWER, message('question2', 'And then?', true)], 2100);
    expect(layout.chatScrolls).toHaveLength(1);

    moveTo(end());
    wheelTo(0);
    show([], 600);
    show([message('welcome', 'Hello')], 700);
    expect(layout.chatScrolls).toHaveLength(1);
  });

  it('stays at the start of a message with noScroll', async () => {
    streamAnswer();

    show([QUESTION, ANSWER, { ...message('timeline', 'The career'), noScroll: true }], 4000);

    await vi.waitFor(() => {
      expect(layout.chatScrolls).toStrictEqual([{ behavior: 'auto', top: 1400 + 30 }]);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Show the replies' }));
    fireEvent.click(screen.getByRole('button', { name: 'Scroll' }));
    expect(layout.chatScrolls).toHaveLength(1);
  });

  describe('without a move of the visitor, still follows the end', () => {
    it('while its smooth scroll is far from the end of a long message', () => {
      streamAnswer();
      show([QUESTION, ANSWER, message('long', 'A long text')], 5000);
      moveTo(1450, 1600, 1599);

      show([QUESTION, ANSWER, message('long', 'A long text'), message('next', 'And maps')], 5100);

      expect(layout.chatScrolls).toHaveLength(1);
    });

    it('after an image that loads moved the end away', () => {
      streamAnswer();
      layout.contentHeight = 2500;

      show([QUESTION, message('answer', 'Alex built robots')], 2524);

      expect(layout.chatScrolls).toHaveLength(1);
    });

    it('after an image that loads during its smooth scroll made the browser move up', () => {
      streamAnswer();
      moveTo(end() - 500);
      // the visitor types their next question, which scrolls nothing
      fireEvent.keyDown(screen.getByRole('button', { name: 'Scroll' }));
      moveTo(end() - 600);

      show([QUESTION, ANSWER, message('next', 'And maps')], 2100);

      expect(layout.chatScrolls).toHaveLength(1);
    });

    it('after a content that got shorter moved up while the next chunk made it longer', () => {
      streamAnswer();
      show([QUESTION, message('answer', 'Alex built robots')], 2024);
      moveTo(end());
      layout.scrollTop = 1100;

      show([QUESTION, message('answer', 'Alex built robots for')], 1724);

      expect(layout.chatScrolls).toHaveLength(1);
    });
  });
});

describe('useScrollChatToBottom', () => {
  it('scrolls to the end even when the visitor scrolled up, and the chat follows it again', () => {
    streamAnswer();
    wheelTo(0);

    fireEvent.click(screen.getByRole('button', { name: 'Scroll' }));
    expect(layout.chatScrolls).toHaveLength(1);

    show([QUESTION, message('answer', 'Alex built robots')], 2024);
    expect(layout.chatScrolls).toHaveLength(1);
  });

  it('refuses to run outside the scroll context', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React logs the error it rethrows
    expect(() => renderWithStore(<ScrollButton />)).toThrow(
      'useScrollChatToBottom must be used within ScrollChatContext',
    );
  });
});
