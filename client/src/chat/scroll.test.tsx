/**
 * The chat follows its end until the visitor scrolls up. jsdom has no layout: the tests give the height of the content,
 * and play the scroll events that a browser sends for the scrolls of the visitor and for the smooth ones of the chat.
 */
import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ChatMessage } from '../store/messages.ts';

import { renderWithStore, setStoreValue } from '../../test/helpers/store.tsx';
import { RESPONSE_TYPE } from '../constants/index.ts';
import { messagesState } from '../store/messages.ts';
import { ScrollChatContext, useCreateContextChatScroll, useScrollChatToBottom } from './scroll.ts';

const SCREEN_HEIGHT = 600;
let contentHeight = 0;
let scrollTop = 0;
/** The scrolls that the chat asked for. */
let chatScrolls: { behavior: string | undefined; top: number }[] = [];

const end = () => contentHeight - SCREEN_HEIGHT;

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
      <div data-testid="list" ref={messageListRef} />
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
  contentHeight = height;
  chatScrolls = [];
  setStoreValue(messagesState, messages);
}

/** Moves the list to each position in turn, with the scroll event of each: the visitor, or a smooth scroll of the chat. */
function moveTo(...positions: number[]) {
  for (const position of positions) {
    scrollTop = position;
    fireEvent.scroll(screen.getByTestId('list'));
  }
}

/** A conversation at its end, whose answer streams. */
function streamAnswer() {
  renderWithStore(<Chat />);
  show([QUESTION, ANSWER], 2000);
  moveTo(end());
}

beforeEach(() => {
  contentHeight = 0;
  scrollTop = 0;
  chatScrolls = [];
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(SCREEN_HEIGHT);
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(() => contentHeight);
  vi.spyOn(Element.prototype, 'scrollTop', 'get').mockImplementation(() => scrollTop);
  vi.spyOn(Element.prototype, 'scrollTop', 'set').mockImplementation((top) => {
    chatScrolls.push({ behavior: 'auto', top });
  });
  Element.prototype.scrollTo = ((options: ScrollToOptions) => {
    chatScrolls.push({ behavior: options.behavior, top: options.top ?? 0 });
  }) as Element['scrollTo'];
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useCreateContextChatScroll', () => {
  it('scrolls at once to the next lines of a streamed answer, and smoothly to a new message', () => {
    streamAnswer();
    show([QUESTION, message('answer', 'Alex built robots')], 2024);
    expect(chatScrolls).toStrictEqual([{ behavior: 'instant', top: 2024 }]);

    moveTo(end());
    show([QUESTION, ANSWER, message('next', 'And maps')], 2100);
    expect(chatScrolls).toStrictEqual([{ behavior: 'auto', top: 2100 }]);
  });

  it('leaves a visitor who scrolled up where they read', () => {
    streamAnswer();
    moveTo(end() - 60);

    // the next chunk, the complete message, a new message, the replies
    show([QUESTION, message('answer', 'Alex built robots')], 2024);
    expect(chatScrolls).toStrictEqual([]);
    show([QUESTION, message('answer', 'Alex built robots &amp; maps')], 2048);
    expect(chatScrolls).toStrictEqual([]);
    show([QUESTION, ANSWER, message('next', 'And maps')], 2100);
    expect(chatScrolls).toStrictEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Show the replies' }));
    expect(chatScrolls).toStrictEqual([]);
  });

  it('adds up the short moves of a slow scroll up', () => {
    streamAnswer();
    moveTo(...Array.from({ length: 10 }, (_, index) => end() - index));

    show([QUESTION, message('answer', 'Alex built robots')], 2024);

    expect(chatScrolls).toStrictEqual([]);
  });

  it('leaves a visitor who jumped to the start just after the content got shorter', () => {
    streamAnswer();
    contentHeight = 1950;
    moveTo(0);

    show([QUESTION, message('answer', 'Alex built robots')], 1974);

    expect(chatScrolls).toStrictEqual([]);
  });

  it('follows the end again once the visitor is back at less than half a screen above it', () => {
    streamAnswer();
    moveTo(0, end() - SCREEN_HEIGHT / 2);
    show([QUESTION, message('answer', 'Alex built robots')], 2000);
    expect(chatScrolls).toStrictEqual([]);

    moveTo(end() - SCREEN_HEIGHT / 2 + 10);
    show([QUESTION, message('answer', 'Alex built robots for')], 2024);
    expect(chatScrolls).toHaveLength(1);
  });

  it('shows the replies under the end that it follows', () => {
    streamAnswer();
    chatScrolls = [];

    fireEvent.click(screen.getByRole('button', { name: 'Show the replies' }));

    expect(chatScrolls).toStrictEqual([{ behavior: 'auto', top: 2000 }]);
  });

  it('scrolls to the message that the visitor sends, and to a new conversation', () => {
    streamAnswer();
    moveTo(0);
    show([QUESTION, ANSWER, message('question2', 'And then?', true)], 2100);
    expect(chatScrolls).toHaveLength(1);

    moveTo(end(), 0);
    show([], SCREEN_HEIGHT);
    show([message('welcome', 'Hello')], 700);
    expect(chatScrolls).toHaveLength(1);
  });

  it('stays at the start of a message with noScroll', async () => {
    streamAnswer();

    show([QUESTION, ANSWER, { ...message('timeline', 'The career'), noScroll: true }], 4000);

    await vi.waitFor(() => {
      expect(chatScrolls).toStrictEqual([{ behavior: 'auto', top: 1400 + 30 }]);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Show the replies' }));
    fireEvent.click(screen.getByRole('button', { name: 'Scroll' }));
    expect(chatScrolls).toHaveLength(1);
  });

  describe('without a move of the visitor, still follows the end', () => {
    it('while its smooth scroll is far from the end of a long message', () => {
      streamAnswer();
      show([QUESTION, ANSWER, message('long', 'A long text')], 5000);
      moveTo(1450, 1600, 1599);

      show([QUESTION, ANSWER, message('long', 'A long text'), message('next', 'And maps')], 5100);

      expect(chatScrolls).toHaveLength(1);
    });

    it('after an image that loads moved the end away', () => {
      streamAnswer();
      contentHeight = 2500;

      show([QUESTION, message('answer', 'Alex built robots')], 2524);

      expect(chatScrolls).toHaveLength(1);
    });

    it('after an image above that got shorter moved the content up', () => {
      streamAnswer();
      show([QUESTION, ANSWER, message('long', 'A long text')], 5000);
      moveTo(1600);
      contentHeight = 4900;
      moveTo(1500);

      show([QUESTION, ANSWER, message('long', 'A long text'), message('next', 'And maps')], 5100);

      expect(chatScrolls).toHaveLength(1);
    });
  });
});

describe('useScrollChatToBottom', () => {
  it('scrolls to the end even when the visitor scrolled up, and the chat follows it again', () => {
    streamAnswer();
    moveTo(0);
    chatScrolls = [];

    fireEvent.click(screen.getByRole('button', { name: 'Scroll' }));
    expect(chatScrolls).toHaveLength(1);

    show([QUESTION, message('answer', 'Alex built robots')], 2024);
    expect(chatScrolls).toHaveLength(1);
  });

  it('refuses to run outside the scroll context', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React logs the error it rethrows
    expect(() => renderWithStore(<ScrollButton />)).toThrow(
      'useScrollChatToBottom must be used within ScrollChatContext',
    );
  });
});
