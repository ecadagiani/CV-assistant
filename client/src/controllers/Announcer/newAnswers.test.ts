import { describe, expect, it } from 'vitest';

import type { AnswerMessage, Exchange } from '../../store/exchanges.ts';

import { RESPONSE_TYPE } from '../../constants/index.ts';
import { newAnswers } from './newAnswers.ts';

const COMMON = { date: new Date(2026, 11, 7), isOwn: false };

const text = (id: string, isPast?: boolean): AnswerMessage => ({
  ...COMMON,
  content: 'The harbor is open.',
  id,
  isPast,
  type: RESPONSE_TYPE.TEXT_RESPONSE,
});
const llmText = (id: string, content: string): AnswerMessage => ({
  ...COMMON,
  content: { isVerified: false, text: content },
  id,
  type: RESPONSE_TYPE.LLM_RESPONSE,
});
const exchange = (...answers: AnswerMessage[]): Exchange => ({ answers, id: 'exchange', question: null });

const idsToSay = (current: Exchange | undefined, streamingId: null | string = null) =>
  newAnswers(current, streamingId).map(({ id }) => id);

describe('newAnswers', () => {
  it('says every answer of the exchange, in their order', () => {
    expect(idsToSay(exchange(text('1'), text('2')))).toStrictEqual(['1', '2']);
    expect(idsToSay(undefined)).toStrictEqual([]);
  });

  it('waits for the last word of an answer that the LLM writes', () => {
    expect(idsToSay(exchange(llmText('1', '')))).toStrictEqual([]);
    expect(idsToSay(exchange(llmText('1', 'The har')), '1')).toStrictEqual([]);
    expect(idsToSay(exchange(llmText('1', 'The harbor is open.')))).toStrictEqual(['1']);
  });

  it('says what surrounds a text that is being written', () => {
    expect(idsToSay(exchange(text('1'), llmText('2', 'The har')), '2')).toStrictEqual(['1']);
  });

  it('leaves out what the visitor knows already', () => {
    expect(idsToSay(exchange(text('1', true), text('2', false)))).toStrictEqual(['2']);
  });
});
