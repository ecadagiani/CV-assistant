/** The chat follows its end until the visitor scrolls up. */
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { notifyResize, stubResizeObserver } from '../../test/helpers/resizeObserver.ts';
import { ScrollButtons } from '../../test/helpers/scrolledChat.tsx';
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
import { renderWithStore, setStoreValue } from '../../test/helpers/store.tsx';
import { ANSWER, QUESTION, streamAnswer } from '../../test/helpers/streamedAnswer.tsx';
import { waitingMessageState } from '../store/messages.ts';

beforeEach(() => {
  stubLayout();
  stubResizeObserver();
});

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
    notifyResize(screen.getByTestId(LIST_ID));
    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('shows a visitor who scrolled up the question they ask while the connection is lost, as any other', () => {
    streamAnswer();
    wheelTo(end() - 60);

    layout.contentHeight = 2100;
    setStoreValue(waitingMessageState, question('waiting', 'And before?'));

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'auto', top: 2100 }]);
  });

  it('adds up the short moves of a slow scroll up', () => {
    streamAnswer();
    wheelTo(...Array.from({ length: 10 }, (_, index) => end() - index));

    show([QUESTION, message('answer', 'Alex built robots')], 2024);

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('leaves a visitor whose slow scroll up is 2 px away from the end', () => {
    streamAnswer();
    wheelTo(end() - 2);

    show([QUESTION, message('answer', 'Alex built robots')], 2000);

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('leaves a visitor whose last scroll has not sent its event yet when the next chunk comes', () => {
    streamAnswer();
    fireEvent.wheel(screen.getByTestId(LIST_ID));
    layout.scrollTop = end() - 60;

    show([QUESTION, message('answer', 'Alex built robots')], 2024);

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('leaves a visitor who jumps to the start just after the replies left', () => {
    streamAnswer();
    layout.contentHeight = 1950;
    layout.scrollTop = end();
    notifyResize(screen.getByTestId(LIST_ID));
    wheelTo(0);

    show([QUESTION, message('answer', 'Alex built robots')], 1974);

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('follows the end again only once the visitor is back at it', () => {
    streamAnswer();
    wheelTo(0, end() - 20);
    show([QUESTION, message('answer', 'Alex built robots')], 2024);
    expect(layout.chatScrolls).toStrictEqual([]);

    // as far from the end as a zoomed-out Chromium can stop
    moveTo(end() - 1.33);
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

  it('leaves a visitor whose Tab, out of the list, moves the focus up into it', () => {
    streamAnswer();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Scroll' }), { key: 'Tab' });
    moveTo(end() - 60);

    show([QUESTION, message('answer', 'Alex built robots')], 2024);

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('leaves a visitor who scrolls up by an input that began before the last chunk', () => {
    streamAnswer();
    fireEvent.pointerDown(screen.getByTestId(LIST_ID));
    show([QUESTION, message('answer', 'Alex built robots')], 2024);
    moveTo(end(), end() - 60);

    show([QUESTION, message('answer', 'Alex built robots for')], 2048);

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('shows the replies under the end that it follows', () => {
    streamAnswer();
    layout.listHeight = 550;

    notifyResize(screen.getByTestId(LIST_ID));

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'auto', top: 2000 }]);
  });

  it('follows an answer that grows while Safari bounces past its end', () => {
    streamAnswer();
    fireEvent.wheel(screen.getByTestId(LIST_ID));
    glideTo(end() + 30);

    show([QUESTION, message('answer', 'Alex built robots')], 2100);

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: 2100 }]);
  });

  it('scrolls to the message that the visitor sends', () => {
    streamAnswer();
    wheelTo(0);
    show([QUESTION, ANSWER, question('question2', 'And then?')], 2100);
    expect(layout.chatScrolls).toHaveLength(1);
  });

  describe('without a move of the visitor, still follows the end', () => {
    it('while its smooth scroll is far from the end of a long message', () => {
      streamAnswer();
      show([QUESTION, ANSWER, message('long', 'A long text')], 5000);
      glideTo(1450, 1600, 1599);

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
      // the visitor did something to the list before the new message, not since
      fireEvent.wheel(screen.getByTestId(LIST_ID));
      show([QUESTION, ANSWER, message('long', 'A long text')], 2500);
      glideTo(1600);
      // the visitor types their next question, which scrolls nothing
      fireEvent.keyDown(screen.getByRole('button', { name: 'Scroll' }));
      glideTo(1500);

      show([QUESTION, ANSWER, message('long', 'A long text'), message('next', 'And maps')], 2600);

      expect(layout.chatScrolls).toHaveLength(1);
    });

    it('after an image that loads made the browser move up, while the next chunk made the content longer', () => {
      streamAnswer();
      show([QUESTION, message('answer', 'Alex built robots')], 2024);
      moveTo(end());
      layout.scrollTop = end() - 11;

      show([QUESTION, message('answer', 'Alex built robots for')], 2037);

      expect(layout.chatScrolls).toHaveLength(1);
    });

    it('after the content got shorter in spite of the next chunk, for a visitor who came back to the end', () => {
      streamAnswer();
      wheelTo(end() - 60, end());
      layout.scrollTop = 1100;

      show([QUESTION, message('answer', 'Alex built robots')], 1724);

      expect(layout.chatScrolls).toHaveLength(1);
    });
  });
});

describe('useChatScroll', () => {
  it('scrolls to the end even when the visitor scrolled up, and the chat follows it again', () => {
    streamAnswer();
    wheelTo(0);

    fireEvent.click(screen.getByRole('button', { name: 'Scroll' }));
    expect(layout.chatScrolls).toHaveLength(1);

    // an image that loads during this scroll makes the browser move up
    glideTo(500, 400);
    moveTo(end());
    show([QUESTION, message('answer', 'Alex built robots')], 2024);
    expect(layout.chatScrolls).toHaveLength(1);
  });

  it('puts the focus on the last exchange, and scrolls nothing', () => {
    streamAnswer();

    fireEvent.click(screen.getByRole('button', { name: 'Focus' }));

    expect(document.activeElement).toBe(screen.getByTestId(EXCHANGE_ID));
    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('refuses to run outside the scroll context', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React logs the error it rethrows
    expect(() => renderWithStore(<ScrollButtons />)).toThrow('useChatScroll must be used within ScrollChatContext');
  });
});
