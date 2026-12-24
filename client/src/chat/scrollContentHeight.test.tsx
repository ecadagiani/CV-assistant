/** The content that changes its height without a new message: a picture that loads late, a timeline that measures itself. */
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { allObserversDisconnected, notifyResize, stubResizeObserver } from '../../test/helpers/resizeObserver.ts';
import {
  end,
  EXCHANGE_ID,
  glideTo,
  layout,
  LIST_ID,
  message,
  moveTo,
  show,
  stubLayout,
  wheelTo,
} from '../../test/helpers/scrolledList.ts';
import { ANSWER, QUESTION, streamAnswer } from '../../test/helpers/streamedAnswer.tsx';

/** Tells the page that the text changes its size, not the list. */
function resizeText(): void {
  notifyResize(screen.getByTestId(EXCHANGE_ID).parentElement ?? undefined);
}

function growTo(height: number): void {
  layout.contentHeight = height;
  resizeText();
}

beforeEach(() => {
  stubLayout();
  stubResizeObserver();
  streamAnswer();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useCreateContextChatScroll, when the content changes its height without a new message', () => {
  it('goes at once to the end that moved away', () => {
    growTo(2500);

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: 2500 }]);
  });

  it('goes back to a long answer that Safari misses when it holds the text in place under a timeline', () => {
    // measured on an iPhone, as the timeline takes the place of the cells that wait for its code
    layout.listHeight = 590;
    layout.exchangeTop = 572;
    screen.getByTestId(LIST_ID).style.scrollPaddingTop = '246px';
    growTo(2348);
    moveTo(326);
    layout.chatScrolls = [];

    layout.exchangeTop = 4352;
    layout.contentHeight = 6128;
    glideTo(4146);
    resizeText();

    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: 4106 }]);
  });

  it('gives back the free space that the content takes', () => {
    layout.exchangeTop = 1800;
    growTo(2000);
    expect(screen.getByTestId(LIST_ID).style.getPropertyValue('--free-space')).toBe('400px');

    growTo(2100);

    expect(screen.getByTestId(LIST_ID).style.getPropertyValue('--free-space')).toBe('300px');
  });

  it('leaves a visitor who scrolled up where they read', () => {
    wheelTo(end() - 60);

    growTo(2500);

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('leaves a visitor who reads the rest of a long answer where they read', () => {
    layout.exchangeTop = 1000;
    wheelTo(1100);

    growTo(2500);

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('lets the smooth scroll to a new message land first', () => {
    show([QUESTION, ANSWER, message('timeline', 'A timeline')], 2300);
    glideTo(1500);
    layout.chatScrolls = [];

    growTo(2500);
    expect(layout.chatScrolls).toStrictEqual([]);

    moveTo(1700);
    expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: 2500 }]);
  });

  it('leaves a visitor who starts to scroll up when nothing has moved', () => {
    fireEvent.wheel(screen.getByTestId(LIST_ID));
    resizeText();
    moveTo(end() - 60);

    show([QUESTION, message('answer', 'Alex built robots')], 2024);

    expect(layout.chatScrolls).toStrictEqual([]);
  });

  it('stops watching when the page goes', () => {
    cleanup();

    expect(allObserversDisconnected()).toBe(true);
  });
});
