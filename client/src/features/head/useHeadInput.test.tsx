import { act, renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it } from 'vitest';

import i18n from 'src/i18n';
import { answerState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { currentInputState, questionValueState } from 'src/store/input';
import { messagesState } from 'src/store/messages';
import { isFaceFrozenState } from 'src/store/settings';
import { isReadOnlyState } from 'src/store/urlFlags';
import { MEDIA } from 'src/styles/breakpoints';

import { matchQueries } from '../../../test/helpers/matchMedia';
import { storedText } from '../../../test/helpers/textMessages';
import { useHeadInput } from './useHeadInput';

const PLACES = {
  dialog: null,
  field: null,
  footer: { height: 100, width: 400, x: 0, y: 800 },
  list: { height: 600, width: 400, x: 0, y: 200 },
  slot: { canvasWidth: 400, height: 200, width: 100, x: 150, y: 0 },
};
/** A line holds twenty characters, 8 px each. */
const FIELD = { fontSize: 16, height: 54, width: 160, x: 20, y: 820 };

describe('useHeadInput', () => {
  it('should be null when the page is not measured yet', () => {
    const { result } = renderHook(() => useHeadInput(null, false), { wrapper: Provider });

    expect(result.current).toBeNull();
  });

  it('should look at the middle of the footer and of the messages when nothing else is open', () => {
    const { result } = renderHook(() => useHeadInput(PLACES, false), { wrapper: Provider });

    expect(result.current?.places).toStrictEqual({
      caret: { x: 200, y: 850 },
      slot: { canvasWidth: 400, height: 200, width: 100, x: 150, y: 0 },
      text: { x: 200, y: 500 },
    });
  });

  it('should listen when the visitor types a question', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(questionValueState, { value: 'Who is Alex?' });

    const { result } = renderHook(() => useHeadInput({ ...PLACES, field: FIELD }, false), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(result.current).toMatchObject({ activity: 'listening', places: { caret: { x: 116, y: 850 } } });
  });

  it('should not listen when the field is still empty', () => {
    const { result } = renderHook(() => useHeadInput({ ...PLACES, field: FIELD }, false), { wrapper: Provider });

    expect(result.current?.activity).toBe('idle');
  });

  it('should not listen when the visitor has left their draft', () => {
    const store = createStore();
    store.set(questionValueState, { value: 'Who is Alex?' });

    const { result } = renderHook(() => useHeadInput(PLACES, false), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(result.current?.activity).toBe('idle');
  });

  it('should look at the middle of the field when the visitor fills the contact form', () => {
    const store = createStore();
    store.set(currentInputState, { data: {}, type: 'CONTACT_SIMPLE' });

    const { result } = renderHook(() => useHeadInput({ ...PLACES, field: FIELD }, false), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(result.current).toMatchObject({ activity: 'listening', places: { caret: { x: 100, y: 847 } } });
  });

  it('should think when the page waits for an answer', () => {
    const store = createStore();
    store.set(answerState, 'pending');

    const { result } = renderHook(() => useHeadInput(PLACES, false), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(result.current?.activity).toBe('thinking');
  });

  it('should not think when the visitor only reads', () => {
    const store = createStore();
    store.set(answerState, 'pending');
    store.set(isReadOnlyState, true);

    const { result } = renderHook(() => useHeadInput(PLACES, false), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(result.current?.activity).toBe('idle');
  });

  it('should read when the visitor reads the page', () => {
    const { result } = renderHook(() => useHeadInput(PLACES, true), { wrapper: Provider });

    expect(result.current?.activity).toBe('reading');
  });

  it('should read the dialog when one is open', () => {
    const places = { ...PLACES, dialog: { height: 400, width: 300, x: 50, y: 100 } };

    const { result } = renderHook(() => useHeadInput(places, false), { wrapper: Provider });

    expect(result.current).toMatchObject({ activity: 'reading', places: { text: { x: 200, y: 300 } } });
  });

  it.each([
    { place: 'beside', query: MEDIA.side, roomShade: '#b4b7bb' },
    { place: 'above', query: MEDIA.stacked, roomShade: '#bcbfc3' },
  ])('should shade its room in $roomShade when it stands $place the text', ({ query, roomShade }) => {
    matchQueries(query);

    const { result } = renderHook(() => useHeadInput(PLACES, false), { wrapper: Provider });

    expect(result.current?.palette.roomShade).toBe(roomShade);
  });

  it.each([
    { phase: 'lost', shade: '#a3a6ac' },
    { phase: 'failed', shade: '#a3a6ac' },
    { phase: 'open', shade: '#3e4249' },
  ] as const)('should shade the head in $shade when the connection is $phase', ({ phase, shade }) => {
    const store = createStore();
    store.set(connectionPhaseState, phase);

    const { result } = renderHook(() => useHeadInput(PLACES, false), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(result.current?.palette.headShade).toBe(shade);
  });

  it('should be off when the connection is lost, whatever the visitor reads', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'lost');

    const { result } = renderHook(() => useHeadInput(PLACES, true), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(result.current?.activity).toBe('off');
  });

  it('should be still when the visitor froze the face', () => {
    const store = createStore();
    store.set(isFaceFrozenState, true);

    const { result } = renderHook(() => useHeadInput(PLACES, false), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(result.current?.isStill).toBe(true);
  });

  it('should be still when the system asks for less motion', () => {
    matchQueries('(prefers-reduced-motion: reduce)');

    const { result } = renderHook(() => useHeadInput(PLACES, false), { wrapper: Provider });

    expect(result.current?.isStill).toBe(true);
  });

  it('should not be still when nobody asks for it', () => {
    const { result } = renderHook(() => useHeadInput(PLACES, false), { wrapper: Provider });

    expect(result.current?.isStill).toBe(false);
  });

  it('should speak the language of the page when the visitor changes it', async () => {
    const store = createStore();
    store.set(messagesState, [{ ...storedText('greeting', ''), content: { en: 'Hello', fr: 'Bonjour' } }]);
    const { result } = renderHook(() => useHeadInput(PLACES, false), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    await act(() => i18n.changeLanguage('fr'));

    expect(result.current?.speech?.text).toBe('Bonjour');
  });

  it('should say nothing when the visitor only reads', () => {
    const store = createStore();
    store.set(isReadOnlyState, true);
    store.set(messagesState, [storedText('greeting', 'Hello')]);

    const { result } = renderHook(() => useHeadInput(PLACES, false), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(result.current?.speech).toBeNull();
  });

  it('should say nothing when the rest of the answer is missing', () => {
    const store = createStore();
    store.set(answerState, 'missing');
    store.set(messagesState, [storedText('wait', 'One moment')]);

    const { result } = renderHook(() => useHeadInput(PLACES, false), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    expect(result.current?.speech).toBeNull();
  });
});
