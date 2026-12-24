/** The first exchange that the visitor can read, which stays in place when a new width gives other lines to the text. */
import { getExchanges, getOffset, getTop } from './listGeometry';

export type Anchor = {
  exchange: Element;
  /** Where the exchange starts, from the top of the list. */
  offset: number;
};

/** Finds the first exchange that shows under what hides the top of the list. */
export function getAnchor(list: HTMLElement, currentExchange: HTMLElement): Anchor {
  const veil = parseFloat(getComputedStyle(list).getPropertyValue('--veil')) || 0;
  const hidden = list.getBoundingClientRect().top + veil;
  const exchange =
    getExchanges(currentExchange).find((shown) => shown.getBoundingClientRect().bottom > hidden) ?? currentExchange;
  return { exchange, offset: getOffset(list, exchange) };
}

/** Puts the exchange back where it was on the page. */
export function restoreAnchor(list: HTMLElement, { exchange, offset }: Anchor): void {
  // WebKit cuts the decimals of a position: while the visitor drags the edge of the window, the text would slide
  list.scrollTo({ behavior: 'instant', top: Math.round(getTop(list, exchange) - offset) });
}
