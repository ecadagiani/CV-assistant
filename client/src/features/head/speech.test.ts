import { describe, expect, it } from 'vitest';

import type { AnswerMessage } from 'src/store/exchanges';

import { storedLlmText, storedQuestion, storedText } from '../../../test/helpers/textMessages';
import { speechOf } from './speech';

const WHOLE = { isWhole: true, language: 'en' } as const;
const UNFINISHED = { isWhole: false, language: 'en' } as const;
const EXCHANGE = { id: 'exchange', question: storedQuestion('question', 'Who is Alex?') };
const SAID = { date: new Date('2026-12-07T10:00:00.000Z'), isOwn: false } as const;
const SKILLS: AnswerMessage = { ...SAID, content: [], id: 'skills', type: 'SKILLS' };
const PICTURE: AnswerMessage = {
  ...SAID,
  content: { picture: '/robot.png', pictureAlt: '', text: 'A robot' },
  id: 'picture',
  type: 'TEXT_WITH_IMAGE',
};

describe('speechOf', () => {
  it.each([
    { answer: storedText('a', 'Hello'), name: 'a text', speech: { id: 'a', isGreeting: false, text: 'Hello' } },
    {
      answer: storedLlmText('b', 'He builds'),
      name: 'the LLM',
      speech: { id: 'b', isGreeting: false, text: 'He builds' },
    },
    { answer: PICTURE, name: 'a picture', speech: { id: 'picture', isGreeting: false, text: 'A robot' } },
  ])('should say the text of $name when it answers', ({ answer, speech }) => {
    expect(speechOf({ ...EXCHANGE, answers: [answer] }, WHOLE)).toStrictEqual(speech);
  });

  it('should speak the language of the page when the text has both', () => {
    const answer: AnswerMessage = { ...SAID, content: { en: 'Hello', fr: 'Bonjour' }, id: 'a', type: 'TEXT_RESPONSE' };

    expect(speechOf({ ...EXCHANGE, answers: [answer] }, { isWhole: true, language: 'fr' })?.text).toBe('Bonjour');
  });

  it('should greet the visitor when they have asked nothing yet', () => {
    const greeting = { answers: [storedText('a', 'Hello')], id: 'greeting', question: null };

    expect(speechOf(greeting, WHOLE)?.isGreeting).toBe(true);
  });

  it('should leave out the addresses of the links when the page does not show them', () => {
    const answer = storedText(
      'a',
      'See [his robots](https://example.com/robots) or :intent-link[write]{payload=contact}.',
    );

    expect(speechOf({ ...EXCHANGE, answers: [answer] }, WHOLE)?.text).toBe('See [his robots] or :intent-link[write].');
  });

  it('should say the last text when a layout follows it', () => {
    const answers = [storedText('a', 'Hello'), storedText('b', 'Here it is'), SKILLS];

    expect(speechOf({ ...EXCHANGE, answers }, WHOLE)?.text).toBe('Here it is');
  });

  it.each([
    { answers: [], reason: 'there is no answer yet' },
    { answers: [SKILLS], reason: 'the answer is a layout' },
    { answers: [storedLlmText('a', '\n')], reason: 'the LLM has written no word yet' },
    { answers: [{ ...storedText('a', 'Hello'), isPast: true }], reason: 'the page opened with the answer' },
  ])('should say nothing when $reason', ({ answers }) => {
    expect(speechOf({ ...EXCHANGE, answers }, WHOLE)).toBeNull();
  });

  it('should say nothing when the page has no message', () => {
    expect(speechOf(undefined, WHOLE)).toBeNull();
  });

  it('should not say a text when more is on its way: it can be a word to make the visitor wait', () => {
    expect(speechOf({ ...EXCHANGE, answers: [storedText('a', 'One moment')] }, UNFINISHED)).toBeNull();
  });

  it('should say what the LLM writes when more is on its way', () => {
    const answers = [storedText('a', 'One moment'), storedLlmText('b', 'He builds'), storedText('c', 'See also')];

    expect(speechOf({ ...EXCHANGE, answers }, UNFINISHED)?.text).toBe('He builds');
  });
});
