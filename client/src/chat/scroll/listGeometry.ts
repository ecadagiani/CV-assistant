/** What the scroll of the conversation measures on the page, and the free space that it leaves under the text. */
import { computeFreeSpace } from './scrollTarget';

type ScrollPosition = {
  /** How far the content scrolls. */
  end: number;
  top: number;
};

/** Where the list is scrolled, between its start and its end: Safari goes past them for a moment, when it bounces. */
export function getScrollPosition({
  clientHeight,
  scrollHeight,
  scrollTop,
}: Pick<HTMLElement, 'clientHeight' | 'scrollHeight' | 'scrollTop'>): ScrollPosition {
  const end = scrollHeight - clientHeight;
  return { end, top: Math.max(0, Math.min(scrollTop, end)) };
}

/** What the head covers at the top of the list, and what stays free under its last line: the styles give both. */
export function getScrollPaddings(list: HTMLElement): { bottom: number; top: number } {
  const { scrollPaddingBottom, scrollPaddingTop } = getComputedStyle(list);
  return { bottom: parseFloat(scrollPaddingBottom) || 0, top: parseFloat(scrollPaddingTop) || 0 };
}

/** From the first exchange of the conversation to the last. */
export const getAllExchanges = (currentExchange: HTMLElement): Element[] => [
  ...(currentExchange.parentElement?.children ?? []),
];

/** Where an element starts, from the top of what the list shows. */
export const getTopOnPage = (list: HTMLElement, element: Element): number =>
  element.getBoundingClientRect().top - list.getBoundingClientRect().top;

/** Where an element starts, from the top of the whole conversation. */
export const getTopInConversation = (list: HTMLElement, element: Element): number =>
  getTopOnPage(list, element) + list.scrollTop;

/** Gives the styles --free-space, for a conversation of these exchanges to start right under the head. */
export function makeFreeSpace(list: HTMLElement, exchanges: readonly Element[]): void {
  const currentExchange = exchanges.at(-1);
  if (!currentExchange) return;

  const paddings = getScrollPaddings(list);
  const freeSpace = computeFreeSpace({
    bottom: getTopInConversation(list, currentExchange) + currentExchange.getBoundingClientRect().height,
    readableHeight: list.clientHeight - paddings.top - paddings.bottom,
    tops: exchanges.map((exchange) => getTopInConversation(list, exchange)),
  });
  list.style.setProperty('--free-space', `${String(Math.floor(freeSpace))}px`);
}
