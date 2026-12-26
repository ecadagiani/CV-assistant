import { describe, expect, it } from 'vitest';

import { pageActivity } from './pageActivity';

const NOTHING = { isOffline: false, isReading: false, isReadOnly: false, isTyping: false, isWaiting: false };

describe('pageActivity', () => {
  it.each([
    { activity: 'off', change: { isOffline: true }, reason: 'the connection is lost' },
    { activity: 'thinking', change: { isWaiting: true }, reason: 'the visitor waits for an answer' },
    { activity: 'listening', change: { isTyping: true }, reason: 'the visitor types' },
    { activity: 'reading', change: { isReading: true }, reason: 'the visitor reads' },
    { activity: 'idle', change: {}, reason: 'nothing happens' },
  ])('should be $activity when $reason', ({ activity, change }) => {
    expect(pageActivity({ ...NOTHING, ...change })).toBe(activity);
  });

  it.each([
    {
      activity: 'off',
      change: { isOffline: true, isReading: true, isTyping: true, isWaiting: true },
      over: 'the rest',
    },
    { activity: 'thinking', change: { isReading: true, isTyping: true, isWaiting: true }, over: 'a draft' },
    { activity: 'listening', change: { isReading: true, isTyping: true }, over: 'a text to read' },
  ])('should be $activity when it competes with $over', ({ activity, change }) => {
    expect(pageActivity({ ...NOTHING, ...change })).toBe(activity);
  });

  it.each([
    { activity: 'off', change: { isOffline: true } },
    { activity: 'reading', change: { isReading: true, isTyping: true, isWaiting: true } },
    { activity: 'idle', change: { isTyping: true, isWaiting: true } },
  ])('should be $activity when the visitor cannot write, in $change', ({ activity, change }) => {
    expect(pageActivity({ ...NOTHING, ...change, isReadOnly: true })).toBe(activity);
  });
});
