import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { notifyResize, stubResizeObserver } from '../../test/helpers/resizeObserver.ts';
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
import { renderWithStore } from '../../test/helpers/store.tsx';
import { useCreateContextChatScroll } from './scroll.ts';
import { useConversationEnd } from './useConversationEnd.ts';

const HISTORY = [question('q1', 'What did Alex build?'), message('a1', 'Robots')];
const QUESTION = question('q2', 'And then?');
const answer = (text: string) => message('a2', text);

function Page() {
  const { currentExchangeRef, messageListRef, modeRef } = useCreateContextChatScroll();
  const { forgetDeparture, ...state } = useConversationEnd({
    currentExchangeRef,
    listRef: messageListRef,
    modeRef,
  });
  return (
    <>
      <div data-testid={LIST_ID} ref={messageListRef}>
        <section data-testid={EXCHANGE_ID} ref={currentExchangeRef} />
      </div>
      <output>{JSON.stringify(state)}</output>
      <button onClick={forgetDeparture} type="button">
        Go to the last answer
      </button>
    </>
  );
}

const state = () =>
  JSON.parse(screen.getByRole('status').textContent) as Omit<ReturnType<typeof useConversationEnd>, 'forgetDeparture'>;
const AT_END = { hasLeftEnd: false, hasUnseenAnswer: false, needsWayDown: false };
const FAR = { hasLeftEnd: true, hasUnseenAnswer: false, needsWayDown: true };

/** The last exchange starts here, in a list of 600 px. */
const EXCHANGE_TOP = 1900;

/** Shows the last answer, whose exchange has this height, and leaves the page where the chat puts it. */
function answerWith(text: string, height: number): void {
  layout.exchangeTop = EXCHANGE_TOP;
  show([...HISTORY, QUESTION, answer(text)], EXCHANGE_TOP + height);
}

beforeEach(() => {
  stubLayout();
  stubResizeObserver();
  renderWithStore(<Page />);
  answerWith('Maps', 200);
  moveTo(end());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useConversationEnd', () => {
  it('tells the head that the visitor is more than half a screen above the end, until they are at it', () => {
    wheelTo(end() - 250);
    expect(state().hasLeftEnd).toBe(false);
    wheelTo(end() - 400);
    expect(state().hasLeftEnd).toBe(true);

    wheelTo(end() - 20);
    expect(state().hasLeftEnd).toBe(true);
    wheelTo(end() - 8);
    expect(state()).toStrictEqual(AT_END);
  });

  it('needs a way down as long as the last question is under the visible part', () => {
    // the exchange is 200 px high
    wheelTo(end() - 190);
    expect(state().needsWayDown).toBe(false);
    wheelTo(end() - 200);
    expect(state().needsWayDown).toBe(true);

    wheelTo(end() - 700, end() - 190);
    expect(state()).toStrictEqual({ hasLeftEnd: true, hasUnseenAnswer: false, needsWayDown: false });
  });

  it('does not take an answer that grows under the page for a visitor who leaves', () => {
    answerWith('Maps for boats', 3000);
    moveTo(EXCHANGE_TOP - 50, EXCHANGE_TOP);

    expect(state()).toStrictEqual(AT_END);
  });

  it('does not take the smooth scroll of the chat for a visitor who leaves', () => {
    layout.exchangeTop = 2100;
    show([...HISTORY, QUESTION, answer('Maps'), question('q3', 'Where?'), message('a3', 'A long text')], 5000);

    glideTo(end() - 2900);

    expect(state()).toStrictEqual(AT_END);
  });

  it.each([5, 100])('tells an answer that grew since the visitor scrolled up by %i px', (distance) => {
    wheelTo(end() - distance);
    expect(state()).toStrictEqual(AT_END);

    answerWith('Maps for boats', 400);
    expect(state()).toStrictEqual({ hasLeftEnd: false, hasUnseenAnswer: true, needsWayDown: true });

    wheelTo(end() - 5);
    expect(state()).toStrictEqual(AT_END);
  });

  it('needs no way down from the question of a long answer, and still waits for its end', () => {
    answerWith('Maps for boats', 3000);
    moveTo(EXCHANGE_TOP);
    wheelTo(EXCHANGE_TOP - 700);
    expect(state()).toStrictEqual(FAR);

    wheelTo(EXCHANGE_TOP + 100);
    expect(state()).toStrictEqual({ ...FAR, needsWayDown: false });

    wheelTo(end());
    expect(state()).toStrictEqual(AT_END);
  });

  it('leaves the head to a visitor who is just above the question of a long answer', () => {
    answerWith('Maps for boats', 3000);
    moveTo(EXCHANGE_TOP);
    wheelTo(EXCHANGE_TOP - 250);

    expect(state()).toStrictEqual(AT_END);
  });

  it('forgets that the visitor left when they ask something else', () => {
    wheelTo(end() - 400);

    show([...HISTORY, QUESTION, answer('Maps'), question('q3', 'Where?')], 2300);

    expect(state()).toStrictEqual(AT_END);
  });

  it('forgets it when something leads them to the last answer', () => {
    wheelTo(end() - 400);

    fireEvent.click(screen.getByRole('button', { name: 'Go to the last answer' }));

    expect(state()).toStrictEqual(AT_END);
  });

  it('forgets it when the page becomes high enough for everything, without a scroll', () => {
    wheelTo(0);
    expect(state()).toStrictEqual(FAR);

    layout.listHeight = 3000;
    notifyResize(screen.getByTestId(LIST_ID));
    expect(state()).toStrictEqual(AT_END);

    // the chat follows the answer again, and has nothing to scroll
    answerWith('Maps for boats', 300);
    expect(state()).toStrictEqual(AT_END);
  });

  it('forgets it when a wider page makes the text short enough for everything', () => {
    wheelTo(0);

    layout.contentHeight = 500;
    layout.exchangeTop = 300;
    fireEvent(window, new Event('resize'));
    notifyResize(screen.getByTestId(LIST_ID));

    expect(state()).toStrictEqual(AT_END);
  });
});
