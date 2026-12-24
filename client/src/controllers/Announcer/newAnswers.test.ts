import { describe, expect, it } from 'vitest';

import type { AnswerMessage, Exchange } from '../../store/exchanges.ts';

import { storedLlmText, storedText } from '../../../test/helpers/textMessages.ts';
import { newAnswers } from './newAnswers.ts';

const text = (id: string, isPast?: boolean) => ({ ...storedText(id, 'The harbor is open.'), isPast });
const exchange = (...answers: AnswerMessage[]): Exchange => ({ answers, id: 'exchange', question: null });

const idsToSay = (current: Exchange | undefined, streamingId: null | string = null) =>
  newAnswers(current, streamingId).map(({ id }) => id);

describe('newAnswers', () => {
  it('says every answer of the exchange, in their order', () => {
    expect(idsToSay(exchange(text('1'), text('2')))).toStrictEqual(['1', '2']);
    expect(idsToSay(undefined)).toStrictEqual([]);
  });

  it('waits for the last word of an answer that the LLM writes', () => {
    expect(idsToSay(exchange(storedLlmText('1', '')))).toStrictEqual([]);
    expect(idsToSay(exchange(storedLlmText('1', 'The har')), '1')).toStrictEqual([]);
    expect(idsToSay(exchange(storedLlmText('1', 'The harbor is open.')))).toStrictEqual(['1']);
  });

  it('says what surrounds a text that is being written', () => {
    expect(idsToSay(exchange(text('1'), storedLlmText('2', 'The har')), '2')).toStrictEqual(['1']);
  });

  it('leaves out what the visitor knows already', () => {
    expect(idsToSay(exchange(text('1', true), text('2', false)))).toStrictEqual(['2']);
  });
});
