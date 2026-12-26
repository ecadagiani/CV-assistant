import { describe, expect, it } from 'vitest';

import { storedLlmText, storedText } from '../../../test/helpers/textMessages';
import { getAnswersToAnnounce } from './answersToAnnounce';

describe('getAnswersToAnnounce', () => {
  it('should give nothing when the conversation is empty', () => {
    expect(getAnswersToAnnounce(undefined, null)).toStrictEqual([]);
  });

  it('should give each answer, in their order, when they are complete', () => {
    const answers = [storedText('1', 'The harbor is open.'), storedLlmText('2', 'It closes at six.')];

    expect(getAnswersToAnnounce({ answers, id: 'question', question: null }, null)).toStrictEqual(answers);
  });

  it('should leave out the last answer alone when its text is still being written', () => {
    const answer = storedText('1', 'The harbor is open.');
    const answers = [answer, storedLlmText('2', 'It closes')];

    expect(getAnswersToAnnounce({ answers, id: 'question', question: null }, '2')).toStrictEqual([answer]);
  });

  it('should leave out an answer of the LLM when its first word is still to come', () => {
    const answers = [storedLlmText('1', '')];

    expect(getAnswersToAnnounce({ answers, id: 'question', question: null }, null)).toStrictEqual([]);
  });

  it('should leave out an answer when the visitor saw it on a past visit', () => {
    const answers = [{ ...storedText('1', 'The harbor is open.'), isPast: true }];

    expect(getAnswersToAnnounce({ answers, id: 'question', question: null }, null)).toStrictEqual([]);
  });
});
