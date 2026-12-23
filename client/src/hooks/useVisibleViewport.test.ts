import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { matchQueries } from '../../test/helpers/matchMedia.ts';
import { useVisibleViewport } from './useVisibleViewport.ts';

const FULL = 714;
const root = document.documentElement;

/** The visual viewport, which jsdom does not have. */
let viewport: { height: number; offsetTop: number; scale: number } & EventTarget;
let field: HTMLTextAreaElement;

/** Gives the page these sizes, as the browser does when its keyboard opens or closes. */
function show(visible: Partial<typeof viewport>, { innerHeight = FULL, pageHeight = FULL } = {}): void {
  Object.assign(viewport, visible);
  vi.stubGlobal('innerHeight', innerHeight);
  vi.spyOn(root, 'clientHeight', 'get').mockReturnValue(pageHeight);
  act(() => {
    viewport.dispatchEvent(new Event('resize'));
  });
}

const state = () => ({
  height: root.style.getPropertyValue('--app-height'),
  isKeyboardOpen: root.hasAttribute('data-keyboard'),
  top: root.style.getPropertyValue('--app-top'),
});
const NOTHING = { height: '', isKeyboardOpen: false, top: '' };

beforeEach(() => {
  viewport = Object.assign(new EventTarget(), { height: FULL, offsetTop: 0, scale: 1 });
  vi.stubGlobal('visualViewport', viewport);
  vi.spyOn(root, 'clientHeight', 'get').mockReturnValue(FULL);
  matchQueries('(pointer: coarse)');
  field = document.body.appendChild(document.createElement('textarea'));
});

afterEach(() => {
  show({ height: FULL, offsetTop: 0, scale: 1 });
  field.remove();
});

describe('useVisibleViewport', () => {
  it.each([
    ['in Chrome on Android', FULL],
    ['in Safari on iOS, where innerHeight shrinks too', 384],
  ])('gives the page the height and the place that the keyboard leaves, %s', (_browser, innerHeight) => {
    renderHook(useVisibleViewport);
    expect(state()).toStrictEqual(NOTHING);

    field.focus();
    show({ height: 384, offsetTop: 330 }, { innerHeight });
    expect(state()).toStrictEqual({ height: '384px', isKeyboardOpen: true, top: '330px' });

    show({ height: FULL, offsetTop: 0 });
    expect(state()).toStrictEqual(NOTHING);
  });

  it('corrects nothing in a window that the keyboard makes shorter', () => {
    renderHook(useVisibleViewport);

    field.focus();
    show({ height: 420 }, { innerHeight: 420, pageHeight: 420 });

    expect(state()).toStrictEqual({ ...NOTHING, isKeyboardOpen: true });
  });

  it('shows the field again when the keyboard makes the page shorter', () => {
    const scrollIntoView = vi.fn();
    field.scrollIntoView = scrollIntoView;
    renderHook(useVisibleViewport);

    field.focus();
    expect(scrollIntoView).not.toHaveBeenCalled();

    show({ height: 420, offsetTop: 60 });
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
  });

  it('forgets the keyboard as soon as the field loses the focus', () => {
    renderHook(useVisibleViewport);
    field.focus();
    show({ height: 420 }, { innerHeight: 420, pageHeight: 420 });

    field.blur();

    expect(state().isKeyboardOpen).toBe(false);
  });

  it.each([
    ['without a text field', { hasFocus: false, isTouch: true }, { height: 420 }, 420],
    ['with a mouse', { hasFocus: true, isTouch: false }, { height: 420 }, 420],
    ['when a bar of the browser covers a little', { hasFocus: true, isTouch: true }, { height: FULL - 24 }, FULL],
    ['when the visitor zooms in', { hasFocus: true, isTouch: true }, { height: 400, scale: 2 }, FULL],
  ])('sees no keyboard %s', (_case, { hasFocus, isTouch }, visible, pageHeight) => {
    if (!isTouch) matchQueries();
    renderHook(useVisibleViewport);

    if (hasFocus) field.focus();
    show(visible, { pageHeight });

    expect(state()).toStrictEqual(NOTHING);
  });

  it('starts from the new width after a rotation', () => {
    const width = vi.spyOn(root, 'clientWidth', 'get').mockReturnValue(390);
    renderHook(useVisibleViewport);
    field.focus();

    width.mockReturnValue(844);
    show({ height: 390 }, { innerHeight: 390, pageHeight: 390 });

    expect(state().isKeyboardOpen).toBe(false);
  });
});
