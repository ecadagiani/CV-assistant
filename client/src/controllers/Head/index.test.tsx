import { waitFor } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HeadInput } from '../../head/types.ts';

import { matchQueries } from '../../../test/helpers/matchMedia.ts';
import { resize, stubResizeObserver } from '../../../test/helpers/resizeObserver.ts';
import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { connectionPhaseState } from '../../store/connection.ts';
import { isFaceFrozenState } from '../../store/settings.ts';
import { MEDIA } from '../../styles/breakpoints.ts';
import { headPalette } from '../../styles/headPalettes.ts';
import Head from './index.tsx';

const inputs: HeadInput[] = [];

vi.mock('../../components/HeadCanvas/index.tsx', () => ({
  default: ({ input }: { input: HeadInput }) => {
    inputs.push(input);
    return null;
  },
}));

function Page({ isReading = false }) {
  const footerRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  return (
    <main ref={pageRef}>
      <Head footerRef={footerRef} isReading={isReading} listRef={listRef} pageRef={pageRef} slotRef={slotRef} />
      <div ref={listRef} />
      <div ref={slotRef} />
      <footer ref={footerRef} />
    </main>
  );
}

/** What the page last told the head, once the code of the head is loaded. */
const lastInput = () =>
  waitFor(() => {
    const input = inputs.at(-1);
    if (!input) throw new Error('The head is not loaded');
    return input;
  });

beforeEach(() => {
  inputs.length = 0;
  stubResizeObserver();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Head', () => {
  it('waits for the size of the page, then gives the head its room', async () => {
    renderWithStore(<Page />);
    expect(inputs).toStrictEqual([]);

    resize({ height: 200, width: 100 });

    await expect(lastInput()).resolves.toMatchObject({
      activity: 'idle',
      places: { slot: { height: 200, width: 100, x: 0, y: 0 }, text: { x: 50, y: 100 } },
    });
  });

  it('gives no room when the page hides it', async () => {
    renderWithStore(<Page />);

    resize({ height: 0, width: 0 });

    await expect(lastInput()).resolves.toMatchObject({ places: { slot: null } });
  });

  it('tells the head that the visitor reads: it steps back beside the text, and keeps its colors above it', async () => {
    renderWithStore(<Page isReading />);
    resize({ height: 200, width: 100 });
    await expect(lastInput()).resolves.toMatchObject({
      activity: 'reading',
      palette: headPalette({ isDimmed: false, isSide: false, scheme: 'light' }),
    });

    matchQueries(MEDIA.side);

    expect(inputs.at(-1)?.palette).toStrictEqual(headPalette({ isDimmed: true, isSide: true, scheme: 'light' }));
  });

  it('switches the head off while the connection is lost, whatever the visitor reads', async () => {
    renderWithStore(<Page isReading />);
    resize({ height: 200, width: 100 });
    await lastInput();

    setStoreValue(connectionPhaseState, 'lost');
    expect(inputs.at(-1)?.activity).toBe('off');

    setStoreValue(connectionPhaseState, 'open');
    expect(inputs.at(-1)?.activity).toBe('reading');
  });

  it('keeps the head still for a visitor who froze it, or who asks for less motion', async () => {
    renderWithStore(<Page />);
    resize({ height: 200, width: 100 });
    await expect(lastInput()).resolves.toMatchObject({ isCalm: false });

    setStoreValue(isFaceFrozenState, true);
    expect(inputs.at(-1)?.isCalm).toBe(true);

    setStoreValue(isFaceFrozenState, false);
    matchQueries('(prefers-reduced-motion: reduce)');
    expect(inputs.at(-1)?.isCalm).toBe(true);
  });
});
