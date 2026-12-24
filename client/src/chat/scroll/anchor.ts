/** The first exchange that the visitor can read, which stays in place when a new width gives other lines to the text. */
import { getAllExchanges, getTopInConversation, getTopOnPage } from './listGeometry';

export type Anchor = {
  exchange: Element;
  topOnPage: number;
};

export function getAnchor(list: HTMLElement, currentExchange: HTMLElement): Anchor {
  // the head and the top line hide the text above the veil
  const veil = parseFloat(getComputedStyle(list).getPropertyValue('--veil')) || 0;
  const hidden = list.getBoundingClientRect().top + veil;
  const exchange =
    getAllExchanges(currentExchange).find((shown) => shown.getBoundingClientRect().bottom > hidden) ?? currentExchange;
  return { exchange, topOnPage: getTopOnPage(list, exchange) };
}

/** Puts the exchange back where it was on the page. */
export function restoreAnchor(list: HTMLElement, { exchange, topOnPage }: Anchor): void {
  // WebKit cuts the decimals of a position: while the visitor drags the edge of the window, the text would slide
  list.scrollTo({ behavior: 'instant', top: Math.round(getTopInConversation(list, exchange) - topOnPage) });
}
