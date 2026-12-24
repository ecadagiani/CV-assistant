/** What the scroll of the conversation measures on the page, and the free space that it leaves under the text. */
import { freeSpaceUnder } from './scrollTarget';

export type ScrollPosition = {
  /** The position of the end: how far the content scrolls. */
  end: number;
  top: number;
};

/** Where the list is scrolled, between its start and its end: Safari goes past them for a moment, when it bounces. */
export function getScrollPosition({ clientHeight, scrollHeight, scrollTop }: HTMLElement): ScrollPosition {
  const end = scrollHeight - clientHeight;
  return { end, top: Math.max(0, Math.min(scrollTop, end)) };
}

/** What the head covers at the top of the list, and what stays free under its last line: the styles give both. */
export function getScrollPaddings(list: HTMLElement): { bottom: number; top: number } {
  const { scrollPaddingBottom, scrollPaddingTop } = getComputedStyle(list);
  return { bottom: parseFloat(scrollPaddingBottom) || 0, top: parseFloat(scrollPaddingTop) || 0 };
}

/** The exchanges of the conversation, from the first one to the last: the children of one element. */
export const getExchanges = (currentExchange: HTMLElement): Element[] => [
  ...(currentExchange.parentElement?.children ?? []),
];

/** Where an element of the list starts, from the top of the list. */
export const getOffset = (list: HTMLElement, element: Element): number =>
  element.getBoundingClientRect().top - list.getBoundingClientRect().top;

/** Where an element of the list starts, from the top of the conversation. */
export const getTop = (list: HTMLElement, element: Element): number => getOffset(list, element) + list.scrollTop;

/**
 * Gives the styles --free-space, which lets a short conversation start right under the head: see freeSpaceUnder.
 * @param isHistory - Whether the visitor has asked nothing in this visit. Once they have, only the last exchange counts:
 *   the previous ones would leave the page in the middle of the answer that pushes them out, and move the line that the
 *   visitor reads.
 */
export function makeFreeSpace(list: HTMLElement, currentExchange: HTMLElement, isHistory: boolean): void {
  const exchanges = isHistory ? getExchanges(currentExchange) : [currentExchange];
  const tops = exchanges.map((exchange) => getTop(list, exchange));
  const paddings = getScrollPaddings(list);
  const bottom = getTop(list, currentExchange) + currentExchange.getBoundingClientRect().height;
  const readableHeight = list.clientHeight - paddings.top - paddings.bottom;
  const freeSpace = freeSpaceUnder({ bottom, readableHeight, tops });
  list.style.setProperty('--free-space', `${String(Math.floor(freeSpace))}px`);
}
