/** The chat in a browser that does not say when a scroll ends: Safari, before its version 26.2. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { glideTo, layout, message, show, stubLayout } from '../../test/helpers/scrolledList.ts';
import { ANSWER, QUESTION, streamAnswer } from '../../test/helpers/streamedAnswer.tsx';

// before the chat is imported: it asks the browser once
vi.hoisted(() => {
  Reflect.deleteProperty(window, 'onscrollend');
});

beforeEach(() => {
  vi.useFakeTimers();
  stubLayout();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('follows the next chunk once its smooth scroll has stopped', () => {
  streamAnswer();
  show([QUESTION, ANSWER, message('next', 'And maps')], 2300);
  glideTo(1500);
  show([QUESTION, ANSWER, message('next', 'And maps for boats')], 2324);
  vi.advanceTimersByTime(90);
  glideTo(1700);
  vi.advanceTimersByTime(90);
  expect(layout.chatScrolls).toStrictEqual([]);

  vi.advanceTimersByTime(10);

  expect(layout.chatScrolls).toStrictEqual([{ behavior: 'instant', top: 2324 }]);
});
