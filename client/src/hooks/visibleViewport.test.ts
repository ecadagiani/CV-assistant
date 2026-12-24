import { describe, expect, it } from 'vitest';

import { getVisiblePart, isKeyboardOpen, keepTallest } from './visibleViewport';

describe('keepTallest', () => {
  it('should keep the height that the page had before its keyboard', () => {
    expect(keepTallest({ height: 714, width: 390 }, { height: 384, width: 390 })).toStrictEqual({
      height: 714,
      width: 390,
    });
  });

  it('should take the height of the page when it is taller', () => {
    expect(keepTallest({ height: 714, width: 390 }, { height: 760, width: 390 })).toStrictEqual({
      height: 760,
      width: 390,
    });
  });

  it('should start again when the phone turns', () => {
    expect(keepTallest({ height: 714, width: 390 }, { height: 338, width: 844 })).toStrictEqual({
      height: 338,
      width: 844,
    });
  });
});

describe('isKeyboardOpen', () => {
  const OPEN = { isTouchScreen: true, isWriting: true, tallestHeight: 800, visibleHeight: 400 };

  it('should be true when a field has the focus and half of the page is left', () => {
    expect(isKeyboardOpen(OPEN)).toBe(true);
  });

  it.each([
    ['only a bar of the browser covers the page', { visibleHeight: 700 }],
    ['three quarters of the page are left', { visibleHeight: 600 }],
    ['no field has the focus', { isWriting: false }],
    ['the screen takes no touch', { isTouchScreen: false }],
  ])('should be false when %s', (_case, difference) => {
    expect(isKeyboardOpen({ ...OPEN, ...difference })).toBe(false);
  });
});

describe('getVisiblePart', () => {
  const COVERED = { isWriting: true, isZoomed: false, offsetTop: 330, pageHeight: 714, visibleHeight: 384 };

  it('should give the height and the place that the keyboard leaves', () => {
    expect(getVisiblePart(COVERED)).toStrictEqual({ height: 384, top: 330 });
  });

  it.each([
    ['the whole window got shorter', { pageHeight: 384 }],
    ['a bar of the browser covers 120 px', { visibleHeight: 594 }],
    ['no field has the focus', { isWriting: false }],
    ['the visitor zooms', { isZoomed: true }],
  ])('should give nothing when %s', (_case, difference) => {
    expect(getVisiblePart({ ...COVERED, ...difference })).toBeNull();
  });
});
