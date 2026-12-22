/**
 * A list that scrolls, in place of the layout that jsdom does not have: the test gives the height of the content, reads
 * the scrolls that the chat asks for, and plays the scroll events, those of the visitor and those of the browser.
 */
import { fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';

/** The data-testid of the list. */
export const LIST_ID = 'list';
const SCREEN_HEIGHT = 600;

export const layout = {
  /** The scrolls that the chat asked for: none moves the list, the test does it with moveTo. */
  chatScrolls: [] as { behavior: string | undefined; top: number }[],
  contentHeight: 0,
  scrollTop: 0,
};

/** The position of the list at its end. */
export const end = () => layout.contentHeight - SCREEN_HEIGHT;

/** Gives every element the size and the position of the layout, until vi.restoreAllMocks(). */
export function stubLayout(): void {
  Object.assign(layout, { chatScrolls: [], contentHeight: 0, scrollTop: 0 });
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(SCREEN_HEIGHT);
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(() => layout.contentHeight);
  vi.spyOn(Element.prototype, 'scrollTop', 'get').mockImplementation(() => layout.scrollTop);
  vi.spyOn(Element.prototype, 'scrollTop', 'set').mockImplementation((top) => {
    layout.chatScrolls.push({ behavior: 'auto', top });
  });
  Element.prototype.scrollTo = ((options: ScrollToOptions) => {
    layout.chatScrolls.push({ behavior: options.behavior, top: options.top ?? 0 });
  }) as Element['scrollTo'];
}

/** Moves the list to each position in turn, with the scroll event of each, as a smooth scroll of the chat does. */
export function moveTo(...positions: number[]): void {
  for (const position of positions) {
    layout.scrollTop = position;
    fireEvent.scroll(screen.getByTestId(LIST_ID));
  }
}

/** Moves the list to each position in turn, by the wheel of the visitor. */
export function wheelTo(...positions: number[]): void {
  fireEvent.wheel(screen.getByTestId(LIST_ID));
  moveTo(...positions);
}
