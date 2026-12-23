import { describe, expect, it } from 'vitest';

import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

import type { AnswerMessage } from '../../store/exchanges.ts';

import { RESPONSE_TYPE } from '../../constants/index.ts';
import { caretPoint, centerOf, pageActivity, speechOf } from './headInput.ts';

const NOTHING = { isOffline: false, isReading: false, isReadOnly: false, isTyping: false, isWaiting: false };
const EVERYTHING = { ...NOTHING, isOffline: true, isReading: true, isTyping: true, isWaiting: true };

describe('pageActivity', () => {
  it.each([
    ['off', EVERYTHING],
    ['thinking', { ...EVERYTHING, isOffline: false }],
    ['listening', { ...EVERYTHING, isOffline: false, isWaiting: false }],
    ['reading', { ...NOTHING, isReading: true }],
    ['idle', NOTHING],
  ] as const)('is %s for %o: the first true one wins', (activity, situation) => {
    expect(pageActivity(situation)).toBe(activity);
  });

  it.each([
    ['off', EVERYTHING],
    ['reading', { ...EVERYTHING, isOffline: false }],
    ['idle', { ...NOTHING, isTyping: true, isWaiting: true }],
  ] as const)('is %s for a visitor who only reads: they ask nothing and write nothing', (activity, situation) => {
    expect(pageActivity({ ...situation, isReadOnly: true })).toBe(activity);
  });
});

const DATE = new Date('2026-12-07T10:00:00.000Z');
const said = { date: DATE, isOwn: false };
const text = (id: string, content: LocalizedText): AnswerMessage => ({
  ...said,
  content,
  id,
  type: RESPONSE_TYPE.TEXT_RESPONSE,
});
const streamed: AnswerMessage = {
  ...said,
  content: { isVerified: false, text: 'Alex builds' },
  id: 'streamed',
  type: RESPONSE_TYPE.LLM_RESPONSE,
};
const announced: AnswerMessage = { ...streamed, content: { isVerified: false, text: '' } };

describe('speechOf', () => {
  const picture: AnswerMessage = {
    ...said,
    content: { picture: '/robot.png', pictureAlt: 'A robot', text: { en: 'A robot', fr: 'Un robot' } },
    id: 'picture',
    type: RESPONSE_TYPE.TEXT_WITH_IMAGE,
  };
  const skills: AnswerMessage = { ...said, content: [], id: 'skills', type: RESPONSE_TYPE.SKILLS };
  const say = (answers: AnswerMessage[], isWhole: boolean) =>
    speechOf({ answers, id: 'exchange', question: null }, { isWhole, language: 'fr' });
  const speech = (...answers: AnswerMessage[]) => say(answers, true);
  const speechMeanwhile = (...answers: AnswerMessage[]) => say(answers, false);

  it.each([
    ['a text', text('a', 'Bonjour'), { id: 'a', text: 'Bonjour' }],
    ['a text in both languages', text('a', { en: 'Hello', fr: 'Bonjour' }), { id: 'a', text: 'Bonjour' }],
    ['a text that streams', streamed, { id: 'streamed', text: 'Alex builds' }],
    ['the text of a picture', picture, { id: 'picture', text: 'Un robot' }],
  ])('says %s', (_name, answer, expected) => {
    expect(speech(answer)).toStrictEqual(expected);
  });

  it('says the last text, and none of the layouts that follow it', () => {
    expect(speech(text('a', 'Bonjour'), text('b', 'Voici'), skills)).toStrictEqual({ id: 'b', text: 'Voici' });
  });

  it('says nothing without a text', () => {
    expect(speechOf(undefined, { isWhole: true, language: 'fr' })).toBeNull();
    expect(speech()).toBeNull();
    expect(speech(skills)).toBeNull();
    expect(speech(announced)).toBeNull();
    expect(speech({ ...announced, content: { isVerified: false, text: '\n' } })).toBeNull();
  });

  it('says only the text that the LLM writes until the answer is whole', () => {
    const wait = text('wait', 'Un instant');

    expect(speechMeanwhile(wait)).toBeNull();
    expect(speechMeanwhile(wait, announced)).toBeNull();
    expect(speechMeanwhile(wait, streamed, text('b', 'Voici'))).toStrictEqual({ id: 'streamed', text: 'Alex builds' });
    expect(speech(wait, streamed, text('b', 'Voici'))).toStrictEqual({ id: 'b', text: 'Voici' });
  });

  it('does not repeat the answers of a conversation that the visitor finds when the page opens', () => {
    expect(speech({ ...text('a', 'Bonjour'), isPast: true })).toBeNull();
  });
});

describe('caretPoint', () => {
  // twenty characters of 8 px in a line
  const field = { fontSize: 16, height: 54, width: 165, x: 100, y: 700 };
  const columnOf = (value: string) => (caretPoint(field, value).x - field.x) / 8;

  it('is at the end of the text, on the last line of the field', () => {
    expect(caretPoint(field, '')).toStrictEqual({ x: 100, y: 730 });
    expect(caretPoint(field, 'Who is')).toStrictEqual({ x: 148, y: 730 });
    expect(caretPoint({ ...field, height: 78 }, 'Who is').y).toBe(754);
  });

  it('goes to the next line with the word that does not fit', () => {
    expect(columnOf('Where does Alex live')).toBe(20);
    expect(columnOf('Where does Alex live ')).toBe(20);
    expect(columnOf('Where does Alex live now')).toBe(3);
    expect(columnOf('Where does Alex lived')).toBe(5);
  });

  it('leaves on its line the start of a word with a hyphen', () => {
    expect(columnOf('Is Alex really well-known')).toBe(5);
    expect(columnOf('Is Alex a well-known')).toBe(20);
  });

  it('starts again after a line break', () => {
    expect(columnOf('Hello,\nwho')).toBe(3);
    expect(columnOf('Hello,\n')).toBe(0);
  });

  it('breaks anywhere a word longer than a line', () => {
    expect(columnOf('a'.repeat(50))).toBe(10);
    expect(columnOf('a'.repeat(40))).toBe(20);
    expect(columnOf(`See ${'a'.repeat(50)}`)).toBe(10);
  });
});

describe('centerOf', () => {
  it('gives the middle of a box', () => {
    expect(centerOf({ height: 100, width: 40, x: 10, y: 20 })).toStrictEqual({ x: 30, y: 70 });
  });
});
