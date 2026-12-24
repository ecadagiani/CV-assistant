/**
 * A list that scrolls, in place of the layout that jsdom does not have: the test gives the height of the content, reads
 * the scrolls that the chat asks for, and plays the scroll events, those of the visitor and those of the browser.
 */
import { fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';

import type { ChatMessage } from '../../src/store/messages.ts';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../src/constants/index.ts';
import { messagesState } from '../../src/store/messages.ts';
import { setStoreValue } from './store.tsx';
import { DATE, storedText } from './textMessages.ts';

/** The data-testid of the list, and of the last exchange in it. */
export const LIST_ID = 'list';
export const EXCHANGE_ID = 'exchange';
const LIST_HEIGHT = 600;
const LIST_WIDTH = 390;

export const layout = {
  /** The scrolls that the chat asked for: none moves the list, the test does it with moveTo. */
  chatScrolls: [] as { behavior: string | undefined; top: number }[],
  contentHeight: 0,
  /** Where the last exchange starts in the content. Out of reach unless a test says so: it fits in the screen. */
  exchangeTop: Infinity,
  listHeight: LIST_HEIGHT,
  listWidth: LIST_WIDTH,
  scrollTop: 0,
};

/** The position of the list at its end. */
export const end = () => Math.max(0, layout.contentHeight - layout.listHeight);

/** Gives every element the size and the position of the layout, until vi.restoreAllMocks(). */
export function stubLayout(): void {
  Object.assign(layout, {
    chatScrolls: [],
    contentHeight: 0,
    exchangeTop: Infinity,
    listHeight: LIST_HEIGHT,
    listWidth: LIST_WIDTH,
    scrollTop: 0,
  });
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(() => layout.listHeight);
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(() => layout.listWidth);
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(() => layout.contentHeight);
  vi.spyOn(Element.prototype, 'scrollTop', 'get').mockImplementation(() => layout.scrollTop);
  vi.spyOn(Element.prototype, 'scrollTop', 'set').mockImplementation((top) => {
    layout.chatScrolls.push({ behavior: 'auto', top });
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function getRect(this: Element) {
    const isExchange = this instanceof HTMLElement && this.dataset['testid'] === EXCHANGE_ID;
    const top = Math.min(layout.exchangeTop, layout.contentHeight);
    return isExchange
      ? DOMRect.fromRect({ height: layout.contentHeight - top, y: top - layout.scrollTop })
      : DOMRect.fromRect();
  });
  Element.prototype.scrollTo = ((options: ScrollToOptions) => {
    layout.chatScrolls.push({ behavior: options.behavior, top: options.top ?? 0 });
  }) as Element['scrollTo'];
}

export const question = (id: string, text: string): ChatMessage => ({
  content: { content: { text }, type: USER_MESSAGE_TYPE.DEFAULT },
  date: new Date(DATE),
  id,
  isOwn: true,
  type: RESPONSE_TYPE.USER_MESSAGE,
});

export const message = (id: string, content: string): ChatMessage => storedText(id, content);

/** Shows these messages, in a content of this height. */
export function show(messages: ChatMessage[], height: number): void {
  layout.contentHeight = height;
  layout.chatScrolls = [];
  setStoreValue(messagesState, messages);
}

/** Moves the list to each position in turn, with the scroll event of each, as a smooth scroll that has not landed. */
export function glideTo(...positions: number[]): void {
  for (const position of positions) {
    layout.scrollTop = position;
    fireEvent.scroll(screen.getByTestId(LIST_ID));
  }
}

/** Moves the list to each position in turn, then stops there. */
export function moveTo(...positions: number[]): void {
  glideTo(...positions);
  fireEvent(screen.getByTestId(LIST_ID), new Event('scrollend'));
}

/** Moves the list to each position in turn, by the wheel of the visitor. */
export function wheelTo(...positions: number[]): void {
  fireEvent.wheel(screen.getByTestId(LIST_ID));
  moveTo(...positions);
}
