/** The knowledge parameters of GET /llm/response (src/routes/llmRoute/knowledgeQuery.ts). */
import { describe, expect, it } from 'vitest';

import { parseKnowledgeQuery } from './knowledgeQuery.ts';

describe('parseKnowledgeQuery', () => {
  it('reads the count and the maximum distance as numbers', () => {
    expect(parseKnowledgeQuery({ knowledgeCount: '3', knowledgeMaxDistance: '0.4' })).toStrictEqual({
      maxDistance: 0.4,
      resultCount: 3,
    });
  });

  it.each([
    [{}],
    [{ knowledgeCount: '', knowledgeMaxDistance: '' }],
    [{ knowledgeCount: ' ', knowledgeMaxDistance: ' ' }],
  ])('gives undefined for the missing, empty or blank parameters of %o, so that the settings apply', (query) => {
    expect(parseKnowledgeQuery(query)).toStrictEqual({ maxDistance: undefined, resultCount: undefined });
  });

  it('keeps an explicit maximum distance of 0, which turns the filter off', () => {
    expect(parseKnowledgeQuery({ knowledgeMaxDistance: '0' })).toStrictEqual({
      maxDistance: 0,
      resultCount: undefined,
    });
  });

  // ['1', '2'] is a parameter given twice, as Express parses it
  it.each(['abc', '-1', ['1', '2']])('refuses the maximum distance %o', (knowledgeMaxDistance) => {
    expect(parseKnowledgeQuery({ knowledgeMaxDistance })).toStrictEqual({
      error: 'Invalid knowledgeMaxDistance, a number of 0 or more (0 turns the filter off)',
    });
  });

  // 1e21 is an integer that JavaScript writes with an exponent
  it.each(['0', 'abc', '-2', '1.5', '1e21', ['1', '2']])('refuses the count %o', (knowledgeCount) => {
    expect(parseKnowledgeQuery({ knowledgeCount })).toStrictEqual({
      error: 'Invalid knowledgeCount, a positive integer',
    });
  });
});
