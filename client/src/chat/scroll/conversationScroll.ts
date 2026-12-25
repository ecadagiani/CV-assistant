import { observeSizes } from 'src/utils/observeSizes';

import type { Anchor } from './anchor';
import type { ChatScroll } from './chatScrollContext';
import type { Messages } from './messagesChange';
import type { ScrollMode, TargetedPosition } from './scrollMode';
import type { ScrollPlace } from './scrollPlace';

import { getAnchor, restoreAnchor } from './anchor';
import {
  getAllExchanges,
  getScrollPaddings,
  getScrollPosition,
  getTopInConversation,
  getTopOnPage,
  makeFreeSpace,
} from './listGeometry';
import { readMessagesChange } from './messagesChange';
import { listenToScrollEnd } from './scrollEnd';
import { listenToScrollInputs } from './scrollInputs';
import { decideFollow, isVisitorReading, modeAfterResize, modeAfterScroll } from './scrollMode';
import { AT_LAST_ANSWER, isSamePlace, nextPlace, withUnseenAnswer } from './scrollPlace';
import { computeTarget } from './scrollTarget';

type Conversation = {
  /** The visitor has asked nothing yet: the page stays at its title. */
  isArrival: boolean;
  /** The page shows that an answer is on its way. */
  isWaiting: boolean;
  messages: Messages;
};

/**
 * Keeps the last exchange in view while its answer grows, and leaves the visitor alone as soon as they scroll away.
 * It follows again once they are back, ask something, or ask to see the last exchange.
 * The decisions are pure functions: this class measures the page, asks them, and scrolls.
 */
export class ConversationScroll implements ChatScroll {
  /** The element that scrolls. The head measures it too. */
  readonly listRef: { current: HTMLElement | null } = { current: null };
  #currentExchange: HTMLElement | null = null;
  #isArrival = true;
  #isWaiting = false;
  #messages: Messages = [];

  #mode: ScrollMode = 'following';
  /** Where the conversation was at the last scroll that counted. */
  #position: TargetedPosition = { end: 0, target: 0, top: 0 };
  /** The visitor did something that can scroll since the chat last scrolled smoothly. */
  #hasVisitorInput = false;
  #anchor: Anchor | null = null;

  #place = AT_LAST_ANSWER;
  readonly #placeListeners = new Set<() => void>();

  /** For the ref of the element that scrolls. */
  readonly attachList = (list: HTMLDivElement) => {
    this.listRef.current = list;
    let width = list.clientWidth;

    const onScroll = () => {
      this.#updateMode(list);
      this.#anchor = this.#currentExchange && getAnchor(list, this.#currentExchange);
      this.#updatePlace(list);
    };
    const onScrollEnd = () => {
      // first: Safari can report the end before the last move, which would then pass for one of the visitor's
      this.#updateMode(list);
      if (this.#mode === 'gliding') this.#mode = 'following';
      // catch up with what arrived during the smooth scroll
      this.#goToTarget({ behavior: 'instant' });
    };
    const onInput = () => {
      this.#hasVisitorInput = true;
    };
    const onListResize = () => {
      // the suggested replies that appear under a streamed answer would cover its last lines, and so would a keyboard
      this.#goToTarget({ behavior: 'auto' });
      // a taller list can show everything, without a scroll
      this.#updatePlace(list);
    };
    const onWindowResize = () => {
      const isNewWidth = list.clientWidth !== width;
      width = list.clientWidth;
      // first: the free space of the former width can be too short for the text to go back to its place
      this.#fitFreeSpace(list);
      if (this.#anchor && isVisitorReading(this.#mode)) restoreAnchor(list, this.#anchor);
      // a move of the chat, or of the browser when the text got shorter: not one of the visitor's
      this.#position = this.#measurePosition(list);
      this.#mode = modeAfterResize(this.#mode, { isNewWidth, to: this.#position });
      this.#goToTarget({ behavior: 'instant' });
    };

    const listeners = new AbortController();
    const { signal } = listeners;
    list.addEventListener('scroll', onScroll, { passive: true, signal });
    listenToScrollEnd(list, onScrollEnd, signal);
    listenToScrollInputs(list, onInput, signal);
    window.addEventListener('resize', onWindowResize, { signal });
    const stopObserving = observeSizes([list], onListResize);
    return () => {
      this.listRef.current = null;
      listeners.abort();
      stopObserving();
    };
  };

  /** For the ref of the last exchange. */
  readonly attachCurrentExchange = (exchange: HTMLElement) => {
    this.#currentExchange = exchange;
    // the text also changes height without a new message: a picture that loads late, a timeline that measures its
    // cards. Not the whole content of the list: its height changes with --free-space
    const text = exchange.parentElement ?? exchange;
    const stopObserving = observeSizes([text], () => {
      this.#goToTarget({ behavior: 'instant' });
    });
    return () => {
      this.#currentExchange = null;
      stopObserving();
    };
  };

  /** Follows a change of the conversation, once it is on the page. */
  follow({ isArrival, isWaiting, messages }: Conversation): void {
    const { behavior, evenIfReading, hasNewAnswer } = readMessagesChange(this.#messages, messages);
    if (this.#isWaiting && !isWaiting) this.#undoSafariJump();
    this.#isArrival = isArrival;
    this.#isWaiting = isWaiting;
    this.#messages = messages;
    this.#goToTarget({ behavior, evenIfReading });
    if (hasNewAnswer && this.#mode === 'above') this.#setPlace(withUnseenAnswer(this.#place));
  }

  readonly showCurrentExchange = () => {
    this.#goToTarget({ behavior: 'auto', evenIfReading: true });
  };

  readonly focusCurrentExchange = () => {
    const target = this.#currentExchange ?? this.listRef.current;
    if (!target) return;
    // not from the start: a click beside the text would then focus the list, and the field would not get the focus back
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  };

  readonly subscribe = (onPlaceChange: () => void) => {
    this.#placeListeners.add(onPlaceChange);
    return () => {
      this.#placeListeners.delete(onPlaceChange);
    };
  };

  /** The same object as long as nothing changes in it, as useSyncExternalStore requires. */
  readonly getPlace = () => this.#place;

  /** Scrolls to the last exchange. A visitor who reads elsewhere stays there, unless `evenIfReading`. */
  #goToTarget({ behavior, evenIfReading = false }: { behavior: ScrollBehavior; evenIfReading?: boolean }) {
    const list = this.listRef.current;
    if (!list) return;

    this.#fitFreeSpace(list);
    // WebKit may not have sent the event of the visitor's last scroll yet
    this.#updateMode(list);
    if (evenIfReading) this.#followAgain();

    const { target, top } = this.#measurePosition(list);
    const { mode, shouldScroll } = decideFollow(this.#mode, { behavior, distanceToTarget: target - top });
    this.#mode = mode;
    if (!shouldScroll) return;
    if (mode === 'gliding') this.#hasVisitorInput = false;
    // scrollHeight, not `end`, which comes from two rounded heights: sent past the end, a browser stops exactly at it
    list.scrollTo({ behavior, top: this.#getTarget(list, list.scrollHeight) });
  }

  /**
   * When an answer replaces the waiting line, Safari can lay out the page between the two. The text is then shorter,
   * and a conversation at its end moves down by the height of the line.
   */
  #undoSafariJump() {
    const list = this.listRef.current;
    if (list && this.#mode === 'following') list.scrollTo({ behavior: 'instant', top: this.#position.top });
  }

  #followAgain() {
    this.#mode = 'following';
    this.#hasVisitorInput = false;
    this.#setPlace(AT_LAST_ANSWER);
  }

  /** Updates the position too, when the move counts: the next one is compared with it. */
  #updateMode(list: HTMLElement) {
    const to = this.#measurePosition(list);
    const mode = modeAfterScroll(this.#mode, { from: this.#position, hasVisitorInput: this.#hasVisitorInput, to });
    if (mode === null) return;
    this.#mode = mode;
    this.#position = to;
  }

  #updatePlace(list: HTMLElement) {
    const { end, top } = getScrollPosition(list);
    this.#setPlace(
      nextPlace(this.#place, {
        distanceToEnd: end - top,
        exchangeTop: this.#currentExchange ? getTopOnPage(list, this.#currentExchange) : Infinity,
        isAbove: this.#mode === 'above',
        pageHeight: list.clientHeight,
      }),
    );
  }

  #setPlace(place: ScrollPlace) {
    if (isSamePlace(place, this.#place)) return;
    this.#place = place;
    for (const onPlaceChange of this.#placeListeners) onPlaceChange();
  }

  #measurePosition(list: HTMLElement): TargetedPosition {
    const { end, top } = getScrollPosition(list);
    return { end, target: this.#getTarget(list, end), top };
  }

  #getTarget(list: HTMLElement, end: number): number {
    if (this.#isArrival) return 0;
    const exchangeTop = this.#currentExchange ? getTopInConversation(list, this.#currentExchange) : Infinity;
    return computeTarget({ end, exchangeTop, spaceAbove: getScrollPaddings(list).top });
  }

  /**
   * Once the visitor has asked something, only the last exchange counts. If the earlier ones did, the growing answer
   * would push them out one by one, and move the line being read each time.
   */
  #fitFreeSpace(list: HTMLElement) {
    if (!this.#currentExchange) return;
    const hasAsked = this.#messages.some(({ isOwn, isPast }) => isOwn && !isPast);
    makeFreeSpace(list, hasAsked ? [this.#currentExchange] : getAllExchanges(this.#currentExchange));
  }
}
