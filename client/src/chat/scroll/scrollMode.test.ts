import { describe, expect, it } from 'vitest';

import { decideFollow, modeAfterResize, modeAfterScroll } from './scrollMode';

describe('modeAfterScroll', () => {
  it.each([
    { after: 'above', before: 'following', from: 1400, move: 'scrolls up from the target', to: 1340 },
    { after: 'above', before: 'above', from: 1340, move: 'goes on up', to: 1280 },
    { after: 'above', before: 'above', from: 1280, move: 'comes down, still above the target', to: 1340 },
    { after: 'following', before: 'above', from: 1340, move: 'comes back to the target', to: 1400 },
    { after: 'under', before: 'above', from: 1340, move: 'goes down past the target', to: 1700 },
    { after: 'under', before: 'following', from: 1400, move: 'reads down from the target', to: 1700 },
    { after: 'following', before: 'under', from: 1700, move: 'goes back up to the target', to: 1400 },
    { after: 'above', before: 'under', from: 1700, move: 'goes back up past the target', to: 1340 },
    { after: 'above', before: 'gliding', from: 900, move: 'stops a smooth scroll of the chat', to: 850 },
  ] as const)('should be $after when the visitor $move', ({ after, before, from, to }) => {
    const mode = modeAfterScroll(before, {
      from: { end: 3000, target: 1400, top: from },
      hasVisitorInput: true,
      to: { end: 3000, target: 1400, top: to },
    });

    expect(mode).toBe(after);
  });

  it.each([
    {
      event: 'the answer grows under the page',
      from: { end: 1400, target: 1400, top: 1400 },
      mode: 'following',
      to: { end: 1500, target: 1500, top: 1400 },
    },
    {
      event: 'a text above the target gets shorter',
      from: { end: 3000, target: 1400, top: 1400 },
      mode: 'following',
      to: { end: 2700, target: 1100, top: 1400 },
    },
    {
      event: 'the browser stops short of the text that it holds in place',
      from: { end: 1400, target: 1400, top: 1400 },
      mode: 'following',
      to: { end: 1900, target: 1900, top: 1389 },
    },
    {
      event: 'Safari goes 40 px past the text that it holds in place',
      from: { end: 3000, target: 1400, top: 1400 },
      mode: 'following',
      to: { end: 6780, target: 5180, top: 5220 },
    },
    {
      event: 'a smooth scroll is on its way',
      from: { end: 3000, target: 1400, top: 900 },
      mode: 'gliding',
      to: { end: 3000, target: 1400, top: 1100 },
    },
    {
      event: 'Safari tells the end of a smooth scroll before its last move',
      from: { end: 3000, target: 1200, top: 1190 },
      mode: 'gliding',
      to: { end: 3000, target: 1200, top: 1240 },
    },
  ] as const)('should still be $mode when $event', ({ from, mode, to }) => {
    expect(modeAfterScroll(mode, { from, hasVisitorInput: false, to })).toBe(mode);
  });

  it('should not count a move when the visitor scrolls up by 1 px', () => {
    const mode = modeAfterScroll('following', {
      from: { end: 1400, target: 1400, top: 1399 },
      hasVisitorInput: true,
      to: { end: 1400, target: 1400, top: 1398 },
    });

    expect(mode).toBeNull();
  });

  it('should be above when a slow scroll goes up by 2 px', () => {
    const mode = modeAfterScroll('following', {
      from: { end: 1400, target: 1400, top: 1400 },
      hasVisitorInput: true,
      to: { end: 1400, target: 1400, top: 1398 },
    });

    expect(mode).toBe('above');
  });

  it('should follow again when a zoomed Chromium stops the visitor 1.33 px above the end', () => {
    const mode = modeAfterScroll('above', {
      from: { end: 1400, target: 1400, top: 1340 },
      hasVisitorInput: true,
      to: { end: 1400, target: 1400, top: 1398.67 },
    });

    expect(mode).toBe('following');
  });

  it.each([
    {
      event: 'a shorter content leaves no room for the position of the page',
      from: { end: 1400, target: 1400, top: 1400 },
      to: { end: 1124, target: 1124, top: 500 },
    },
    {
      event: 'a shorter content moves its target further up than the page',
      from: { end: 3000, target: 1400, top: 1400 },
      to: { end: 2900, target: 1100, top: 1350 },
    },
    {
      event: 'only the target moves up',
      from: { end: 3000, target: 1400, top: 1400 },
      to: { end: 3000, target: 1100, top: 1400 },
    },
  ])('should still follow a visitor who has only touched the page when $event', ({ from, to }) => {
    expect(modeAfterScroll('following', { from, hasVisitorInput: true, to })).toBe('following');
  });

  it('should be under when a search in the page goes down a long answer without an input', () => {
    const mode = modeAfterScroll('following', {
      from: { end: 3000, target: 1200, top: 1200 },
      hasVisitorInput: false,
      to: { end: 3100, target: 1200, top: 1500 },
    });

    expect(mode).toBe('under');
  });

  it('should be under when the target comes above a visitor who reads above it', () => {
    const mode = modeAfterScroll('above', {
      from: { end: 3000, target: 2000, top: 1500 },
      hasVisitorInput: false,
      to: { end: 3000, target: 1400, top: 1500 },
    });

    expect(mode).toBe('under');
  });
});

describe('modeAfterResize', () => {
  it('should go back to the question when a new width puts it under what the visitor reads', () => {
    const mode = modeAfterResize('under', { isNewWidth: true, to: { end: 3000, target: 1200, top: 1100 } });

    expect(mode).toBe('following');
  });

  it('should leave the visitor alone when a keyboard opens at the same width', () => {
    const mode = modeAfterResize('under', { isNewWidth: false, to: { end: 3000, target: 1200, top: 1100 } });

    expect(mode).toBe('under');
  });

  it('should leave the visitor alone when the question is still above what they read', () => {
    const mode = modeAfterResize('under', { isNewWidth: true, to: { end: 3000, target: 1200, top: 1300 } });

    expect(mode).toBe('under');
  });

  it('should leave the visitor alone when they read above the question', () => {
    const mode = modeAfterResize('above', { isNewWidth: true, to: { end: 3000, target: 1200, top: 700 } });

    expect(mode).toBe('above');
  });
});

describe('decideFollow', () => {
  it('should leave the page still when the visitor reads above', () => {
    const decision = decideFollow('above', { behavior: 'auto', distanceToTarget: 500 });

    expect(decision).toStrictEqual({ mode: 'above', shouldScroll: false });
  });

  it('should leave the page still when the visitor reads the rest of a long answer', () => {
    const decision = decideFollow('under', { behavior: 'auto', distanceToTarget: -500 });

    expect(decision).toStrictEqual({ mode: 'under', shouldScroll: false });
  });

  it('should glide when a new message comes', () => {
    const decision = decideFollow('following', { behavior: 'auto', distanceToTarget: 300 });

    expect(decision).toStrictEqual({ mode: 'gliding', shouldScroll: true });
  });

  it('should scroll at once when an answer grows', () => {
    const decision = decideFollow('following', { behavior: 'instant', distanceToTarget: 24 });

    expect(decision).toStrictEqual({ mode: 'following', shouldScroll: true });
  });

  it('should let the smooth scroll land when the answer grows meanwhile', () => {
    const decision = decideFollow('gliding', { behavior: 'instant', distanceToTarget: 24 });

    expect(decision).toStrictEqual({ mode: 'gliding', shouldScroll: false });
  });

  it('should glide further when another message comes during a smooth scroll', () => {
    const decision = decideFollow('gliding', { behavior: 'auto', distanceToTarget: 300 });

    expect(decision).toStrictEqual({ mode: 'gliding', shouldScroll: true });
  });

  it('should not wait for the end of a scroll when a zoomed Chromium already rests 1.33 px from the target', () => {
    const decision = decideFollow('gliding', { behavior: 'auto', distanceToTarget: 1.33 });

    expect(decision).toStrictEqual({ mode: 'following', shouldScroll: false });
  });
});
