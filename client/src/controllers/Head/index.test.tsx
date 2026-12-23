import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ChatMessage } from '../../store/messages.ts';

import { HeadPage } from '../../../test/helpers/headPage.tsx';
import { matchQueries } from '../../../test/helpers/matchMedia.ts';
import { resize, resizeElement, stubResizeObserver } from '../../../test/helpers/resizeObserver.ts';
import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { lastInput } from '../../../test/helpers/watchedHead.ts';
import { INPUT_TYPE, RESPONSE_TYPE } from '../../constants/index.ts';
import i18n from '../../i18n/index.ts';
import { incognitoState } from '../../store/chat.ts';
import { connectionPhaseState } from '../../store/connection.ts';
import { defaultInputValueState, inputTypeState } from '../../store/input.ts';
import { messagesState } from '../../store/messages.ts';
import { isFaceFrozenState } from '../../store/settings.ts';
import { MEDIA } from '../../styles/breakpoints.ts';
import { headPalette } from '../../styles/headPalettes.ts';
import { centerOf } from './headInput.ts';

vi.mock('../../head/index.ts', async () => (await import('../../../test/helpers/watchedHead.ts')).watchedHead);

const DATE = new Date('2026-12-07T10:00:00.000Z');
const GREETING: ChatMessage = {
  content: { en: 'Hello', fr: 'Bonjour' },
  date: DATE,
  id: 'greeting',
  isOwn: false,
  type: RESPONSE_TYPE.TEXT_RESPONSE,
};

/** Opens a page that greets the visitor, and waits for the head. */
async function openPage(props: { isReading?: boolean } = {}) {
  renderWithStore(<HeadPage {...props} />);
  resize({ height: 200, width: 100 });
  setStoreValue(messagesState, [GREETING]);
  await waitFor(() => {
    expect(lastInput()).not.toBeNull();
  });
}

/** Puts the visitor in the field of the page, at this place. */
function focusField(box: DOMRectInit) {
  const field = screen.getByRole('textbox');
  resizeElement(field, box);
  act(() => {
    field.focus();
  });
  return field;
}

/** Opens the dialog of the page, which takes the focus. */
async function openDialog(box: DOMRectInit) {
  const dialog = screen.getByRole<HTMLDialogElement>('dialog', { hidden: true });
  resizeElement(dialog, box);
  dialog.showModal();
  act(() => {
    screen.getByRole('button', { name: 'Close' }).focus();
  });
  await waitFor(() => {
    expect(lastInput()?.places.text).toStrictEqual(centerOf(DOMRect.fromRect(box)));
  });
}

beforeEach(stubResizeObserver);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Head', () => {
  it('waits for the first text of the page', async () => {
    renderWithStore(<HeadPage />);
    resize({ height: 200, width: 100 });
    await act(() => vi.dynamicImportSettled());
    expect(lastInput()).toBeNull();

    setStoreValue(messagesState, [GREETING]);

    await waitFor(() => {
      expect(lastInput()).not.toBeNull();
    });
  });

  it('has its place, and the text beside it', async () => {
    await openPage();
    expect(lastInput()).toMatchObject({
      activity: 'idle',
      places: { slot: { height: 200, width: 100, x: 0, y: 0 }, text: { x: 50, y: 100 } },
    });

    resize({ height: 0, width: 0 });
    expect(lastInput()).toMatchObject({ places: { slot: null } });
  });

  it('says the greeting in the language of the page, and nothing to a visitor who only reads', async () => {
    await openPage();
    expect(lastInput()?.speech).toStrictEqual({ id: 'greeting', text: 'Hello' });

    await act(() => i18n.changeLanguage('fr'));
    expect(lastInput()?.speech).toStrictEqual({ id: 'greeting', text: 'Bonjour' });

    setStoreValue(incognitoState, true);
    expect(lastInput()?.speech).toBeNull();
  });

  it('listens to a visitor who types, and follows the end of their text', async () => {
    await openPage();
    focusField({ height: 54, width: 160, x: 20, y: 700 });
    expect(lastInput()).toMatchObject({ activity: 'idle', places: { caret: { x: 20, y: 730 } } });

    setStoreValue(defaultInputValueState, { value: 'Who is Alex?' });
    expect(lastInput()).toMatchObject({ activity: 'listening', places: { caret: { x: 116, y: 730 } } });

    // the last word goes to the next line
    setStoreValue(defaultInputValueState, { value: 'Who is Alex? And where' });
    expect(lastInput()).toMatchObject({ activity: 'listening', places: { caret: { x: 60, y: 730 } } });
  });

  it('forgets a draft that the visitor has left', async () => {
    await openPage();
    setStoreValue(defaultInputValueState, { value: 'Who' });
    const field = focusField({ height: 54, width: 160 });
    expect(lastInput()?.activity).toBe('listening');

    act(() => {
      field.blur();
    });
    expect(lastInput()?.activity).toBe('idle');
  });

  it('looks at the field of the contact form that the visitor fills', async () => {
    await openPage();
    setStoreValue(inputTypeState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(lastInput()?.activity).toBe('idle');

    focusField({ height: 40, width: 60, x: 10, y: 500 });
    expect(lastInput()).toMatchObject({ activity: 'listening', places: { caret: { x: 40, y: 520 } } });
  });

  it('steps back beside a visitor who reads the page, and keeps its colors above them', async () => {
    await openPage({ isReading: true });
    expect(lastInput()).toMatchObject({
      activity: 'reading',
      palette: headPalette({ isDimmed: false, isSide: false, scheme: 'light' }),
    });

    matchQueries(MEDIA.side);
    expect(lastInput()?.palette).toStrictEqual(headPalette({ isDimmed: true, isSide: true, scheme: 'light' }));
  });

  it('looks at the dialog that is open beside it, and steps back, even over a draft', async () => {
    await openPage();
    matchQueries(MEDIA.side);
    setStoreValue(defaultInputValueState, { value: 'Who' });
    focusField({ height: 54, width: 160 });

    await openDialog({ height: 400, width: 300, x: 50, y: 100 });

    expect(lastInput()).toMatchObject({
      activity: 'reading',
      palette: headPalette({ isDimmed: true, isSide: true, scheme: 'light' }),
      places: { text: { x: 200, y: 300 } },
    });
  });

  it.each([
    ['above', false],
    ['beside', true],
  ])('is off and dimmed %s the text while the connection is lost', async (_place, isSide) => {
    await openPage();
    if (isSide) matchQueries(MEDIA.side);
    const colors = (isDimmed: boolean) => headPalette({ isDimmed, isSide, scheme: 'light' });
    expect(lastInput()?.palette).toStrictEqual(colors(false));

    setStoreValue(connectionPhaseState, 'lost');
    expect(lastInput()).toMatchObject({ activity: 'off', palette: colors(true) });

    setStoreValue(connectionPhaseState, 'open');
    expect(lastInput()).toMatchObject({ activity: 'idle', palette: colors(false) });
  });

  it('is off while there is no connection, whatever the visitor reads', async () => {
    await openPage({ isReading: true });

    setStoreValue(connectionPhaseState, 'lost');
    expect(lastInput()?.activity).toBe('off');

    setStoreValue(connectionPhaseState, 'open');
    expect(lastInput()?.activity).toBe('reading');

    setStoreValue(connectionPhaseState, 'failed');
    expect(lastInput()?.activity).toBe('off');
  });

  it('is calm for a visitor who froze it, or who asks for less motion', async () => {
    await openPage();
    expect(lastInput()?.isCalm).toBe(false);

    setStoreValue(isFaceFrozenState, true);
    expect(lastInput()?.isCalm).toBe(true);

    setStoreValue(isFaceFrozenState, false);
    matchQueries('(prefers-reduced-motion: reduce)');
    expect(lastInput()?.isCalm).toBe(true);
  });
});
