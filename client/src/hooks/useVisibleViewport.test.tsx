/** The browser tests shorten the window. Only these ones play a keyboard that covers the page, as an iPhone does. */
import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { matchQueries } from '../../test/helpers/matchMedia';
import { useVisibleViewport } from './useVisibleViewport';

const root = document.documentElement;
const viewport = Object.assign(new EventTarget(), { height: 714, offsetTop: 0, scale: 1 });

// a phone of 714 px, before its keyboard opens
beforeEach(() => {
  Object.assign(viewport, { height: 714, offsetTop: 0, scale: 1 });
  vi.stubGlobal('visualViewport', viewport);
  vi.spyOn(root, 'clientHeight', 'get').mockReturnValue(714);
  matchQueries('(pointer: coarse)');
});

afterEach(() => {
  for (const name of ['data-keyboard', 'data-zoomed', 'style']) root.removeAttribute(name);
});

describe('useVisibleViewport', () => {
  it('should fit the page above the keyboard that covers it', () => {
    render(<textarea />);
    renderHook(useVisibleViewport);
    screen.getByRole('textbox').focus();

    Object.assign(viewport, { height: 384, offsetTop: 330 });
    viewport.dispatchEvent(new Event('resize'));

    expect(root.getAttribute('style')).toBe('--app-height: 384px; --app-top: 330px;');
    expect(root.hasAttribute('data-keyboard')).toBe(true);
  });

  it('should follow the part of the page in sight when it moves', () => {
    render(<textarea />);
    renderHook(useVisibleViewport);
    screen.getByRole('textbox').focus();
    Object.assign(viewport, { height: 384, offsetTop: 330 });
    viewport.dispatchEvent(new Event('resize'));

    viewport.offsetTop = 110;
    viewport.dispatchEvent(new Event('scroll'));

    expect(root.getAttribute('style')).toBe('--app-height: 384px; --app-top: 110px;');
  });

  it('should give the page its height back when the keyboard closes', () => {
    render(<textarea />);
    renderHook(useVisibleViewport);
    screen.getByRole('textbox').focus();
    Object.assign(viewport, { height: 384, offsetTop: 330 });
    viewport.dispatchEvent(new Event('resize'));

    Object.assign(viewport, { height: 714, offsetTop: 0 });
    viewport.dispatchEvent(new Event('resize'));

    expect(root.getAttribute('style')).toBe('');
    expect(root.hasAttribute('data-keyboard')).toBe(false);
  });

  it('should scroll to the field again when the page gets shorter', () => {
    render(<textarea />);
    renderHook(useVisibleViewport);
    const field = screen.getByRole('textbox');
    field.focus();
    const scrollIntoView = vi.spyOn(field, 'scrollIntoView');

    Object.assign(viewport, { height: 384, offsetTop: 330 });
    viewport.dispatchEvent(new Event('resize'));

    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
  });

  it('should not scroll to the field when only a bar of the browser shows', () => {
    render(<textarea />);
    renderHook(useVisibleViewport);
    const field = screen.getByRole('textbox');
    field.focus();
    const scrollIntoView = vi.spyOn(field, 'scrollIntoView');

    viewport.height = 660;
    viewport.dispatchEvent(new Event('resize'));

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('should see no keyboard when the focus is on a control that opens none', () => {
    render(<input type="radio" />);
    renderHook(useVisibleViewport);
    screen.getByRole('radio').focus();

    viewport.height = 384;
    viewport.dispatchEvent(new Event('resize'));

    expect(root.hasAttribute('data-keyboard')).toBe(false);
  });

  it('should still mark the keyboard when the focus goes from a field to the next one', () => {
    render(
      <>
        <input aria-label="Name" />
        <textarea aria-label="Message" />
      </>,
    );
    renderHook(useVisibleViewport);
    screen.getByRole('textbox', { name: 'Name' }).focus();
    viewport.height = 384;
    viewport.dispatchEvent(new Event('resize'));

    screen.getByRole('textbox', { name: 'Message' }).focus();

    expect(root.hasAttribute('data-keyboard')).toBe(true);
  });

  it('should no longer mark the keyboard when the field loses the focus', () => {
    render(<textarea />);
    renderHook(useVisibleViewport);
    const field = screen.getByRole('textbox');
    field.focus();
    viewport.height = 384;
    viewport.dispatchEvent(new Event('resize'));

    field.blur();

    expect(root.hasAttribute('data-keyboard')).toBe(false);
  });

  it('should change nothing while the visitor presses a button, or it would leave their finger', () => {
    render(
      <>
        <textarea />
        <button type="button">Send</button>
      </>,
    );
    renderHook(useVisibleViewport);
    screen.getByRole('textbox').focus();
    Object.assign(viewport, { height: 384, offsetTop: 110 });
    viewport.dispatchEvent(new Event('resize'));

    fireEvent.mouseDown(screen.getByRole('button'));
    screen.getByRole('button').focus();

    expect(root.hasAttribute('data-keyboard')).toBe(true);
  });

  it('should keep the page above the keyboard after the press, until it closes', () => {
    render(
      <>
        <textarea />
        <button type="button">Send</button>
      </>,
    );
    renderHook(useVisibleViewport);
    screen.getByRole('textbox').focus();
    Object.assign(viewport, { height: 384, offsetTop: 110 });
    viewport.dispatchEvent(new Event('resize'));

    fireEvent.mouseDown(screen.getByRole('button'));
    screen.getByRole('button').focus();
    // the finger can leave the button before it lifts
    fireEvent.mouseUp(document.body);

    expect(root.hasAttribute('data-keyboard')).toBe(false);
    expect(root.getAttribute('style')).toBe('--app-height: 384px; --app-top: 110px;');
  });

  it('should give the page its height back as soon as the phone turns, before Safari resizes the viewport', () => {
    render(<textarea />);
    renderHook(useVisibleViewport);
    const field = screen.getByRole('textbox');
    field.focus();
    Object.assign(viewport, { height: 388, offsetTop: 314 });
    viewport.dispatchEvent(new Event('resize'));
    field.blur();

    vi.spyOn(root, 'clientHeight', 'get').mockReturnValue(338); // on its side
    window.dispatchEvent(new Event('resize'));

    expect(root.getAttribute('style')).toBe('');
  });

  it('should not see a keyboard when a phone on its side turns upright, before Safari resizes the viewport', () => {
    vi.spyOn(root, 'clientHeight', 'get').mockReturnValue(338); // on its side
    viewport.height = 338;
    render(<textarea />);
    renderHook(useVisibleViewport);
    screen.getByRole('textbox').focus();

    vi.spyOn(root, 'clientHeight', 'get').mockReturnValue(714); // upright, while the viewport still says 338
    window.dispatchEvent(new Event('resize'));

    expect(root.getAttribute('style')).toBeNull();
  });

  it('should not take a zoom for a keyboard', () => {
    render(<textarea />);
    renderHook(useVisibleViewport);
    screen.getByRole('textbox').focus();

    Object.assign(viewport, { height: 357, scale: 2 });
    viewport.dispatchEvent(new Event('resize'));

    expect(root.hasAttribute('data-keyboard')).toBe(false);
  });

  it('should tell the styles that the visitor zooms', () => {
    renderHook(useVisibleViewport);

    viewport.scale = 2;
    viewport.dispatchEvent(new Event('resize'));

    expect(root.hasAttribute('data-zoomed')).toBe(true);
  });
});
