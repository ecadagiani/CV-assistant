import { act, render, screen, waitFor } from '@testing-library/react';
import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  allObserversDisconnected,
  resize,
  resizeElement,
  stubResizeObserver,
} from '../../../test/helpers/resizeObserver.ts';
import { usePagePlaces } from './usePagePlaces.ts';

const FIELD_STYLE = { fontSize: 16, padding: '4px 6px 4px 10px' };

/** A page with two places for the head, as before and after the first question, that shows what the hook measures. */
function Page({ place = 'welcome' }: { place?: 'conversation' | 'welcome' }) {
  const footerRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLElement>(null);
  const welcomeRef = useRef<HTMLDivElement>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const slotRef = place === 'welcome' ? welcomeRef : conversationRef;
  const places = usePagePlaces({ footerRef, listRef, pageRef, slotRef });
  return (
    <>
      <main ref={pageRef}>
        <div ref={listRef} />
        <div data-testid="welcome" ref={welcomeRef} />
        <div data-testid="conversation" ref={conversationRef} />
        <dialog aria-label="A picture" />
        <footer ref={footerRef}>
          <input aria-label="Name" style={FIELD_STYLE} />
          <textarea aria-label="Message" style={FIELD_STYLE} />
          <button type="button">Send</button>
        </footer>
      </main>
      {createPortal(<dialog aria-label="An event" />, document.body)}
      <output>{JSON.stringify(places)}</output>
    </>
  );
}

const dialogNamed = (name: string) => screen.getByLabelText<HTMLDialogElement>(name);

const measured = (): unknown => JSON.parse(screen.getByRole('status').textContent);

beforeEach(() => {
  stubResizeObserver();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('usePagePlaces', () => {
  it('gives nothing until the page is measured, then its places from the corner of the page', () => {
    render(<Page />);
    expect(measured()).toBeNull();

    vi.spyOn(screen.getByRole('main'), 'clientWidth', 'get').mockReturnValue(400);
    resize({ height: 200, width: 100 });
    resizeElement(screen.getByRole('main'), { height: 900, width: 400, x: 0, y: 30 });
    resizeElement(screen.getByTestId('welcome'), { height: 300, width: 200, x: 100, y: 60 });
    resizeElement(screen.getByRole('contentinfo'), { height: 120, width: 400, x: 0, y: 810 });

    expect(measured()).toStrictEqual({
      dialog: null,
      field: null,
      footer: { height: 120, width: 400, x: 0, y: 780 },
      list: { height: 200, width: 100, x: 0, y: -30 },
      slot: { canvasWidth: 400, height: 300, width: 200, x: 100, y: 30 },
    });
  });

  it('gives no place to the head where the page does not display it', () => {
    render(<Page />);
    resize({ height: 200, width: 100 });
    resizeElement(screen.getByTestId('welcome'), { height: 0, width: 0 });

    expect(measured()).toMatchObject({ slot: null });
  });

  it('follows the head to its other place', () => {
    const { rerender } = render(<Page place="welcome" />);
    resize({ height: 200, width: 100 });

    rerender(<Page place="conversation" />);
    resizeElement(screen.getByTestId('conversation'), { height: 150, width: 80, x: 5, y: 5 });

    expect(measured()).toMatchObject({ slot: { height: 150, width: 80, x: 5, y: 5 } });
  });

  it.each(['Name', 'Message'])('follows the field that the visitor fills, and forgets it after: %s', (name) => {
    render(<Page />);
    resize({ height: 200, width: 100 });
    const field = screen.getByRole('textbox', { name });
    resizeElement(field, { height: 40, width: 76, x: 10, y: 500 });

    act(() => {
      field.focus();
    });
    // the room of its text
    expect(measured()).toMatchObject({ field: { fontSize: 16, height: 40, width: 60, x: 20, y: 500 } });

    act(() => {
      screen.getByRole('button', { name: 'Send' }).focus();
    });
    expect(measured()).toMatchObject({ field: null });
  });

  it.each([
    ['in the page', 'A picture'],
    ['in the body', 'An event'],
  ])('follows a dialog %s from the moment it opens until it closes', async (_place, name) => {
    render(<Page />);
    resize({ height: 200, width: 100 });
    const dialog = dialogNamed(name);
    resizeElement(dialog, { height: 400, width: 300, x: 50, y: 100 });
    expect(measured()).toMatchObject({ dialog: null });

    dialog.showModal();
    await waitFor(() => {
      expect(measured()).toMatchObject({ dialog: { height: 400, width: 300, x: 50, y: 100 } });
    });

    dialog.close();
    await waitFor(() => {
      expect(measured()).toMatchObject({ dialog: null });
    });
  });

  it('follows the dialog that covers another one, then the one that it covered', async () => {
    render(<Page />);
    resize({ height: 200, width: 100 });
    const under = dialogNamed('A picture');
    const over = dialogNamed('An event');
    resizeElement(under, { height: 400, width: 300, x: 50, y: 100 });
    resizeElement(over, { height: 600, width: 500, x: 10, y: 20 });

    under.showModal();
    over.showModal();
    await waitFor(() => {
      expect(measured()).toMatchObject({ dialog: { height: 600, width: 500, x: 10, y: 20 } });
    });

    over.close();
    await waitFor(() => {
      expect(measured()).toMatchObject({ dialog: { height: 400, width: 300, x: 50, y: 100 } });
    });
  });

  it('stops measuring once the head has left', () => {
    const forgetDialogs = vi.spyOn(MutationObserver.prototype, 'disconnect');
    const { unmount } = render(<Page />);
    unmount();

    expect(allObserversDisconnected()).toBe(true);
    expect(forgetDialogs).toHaveBeenCalledOnce();
  });
});
