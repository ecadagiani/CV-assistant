import { describe, expect, it } from 'vitest';

import { parseHistory } from './historyQuery.ts';

const HISTORY = [
  { assistant: 'Hiking.', user: 'His hobbies?' },
  { assistant: 'For the view.', user: 'Why?' },
];

describe('parseHistory', () => {
  it.each([undefined, ''])('gives no history for %j', (value) => {
    expect(parseHistory(value)).toStrictEqual({ history: [] });
  });

  it('reads the JSON of the exchanges, in order', () => {
    expect(parseHistory(JSON.stringify(HISTORY))).toStrictEqual({ history: HISTORY });
  });

  it.each([
    ['a text that is not JSON', 'His hobbies?'],
    ['an object', '{"user":"a","assistant":"b"}'],
    ['an exchange without answer', '[{"user":"a"}]'],
    ['an exchange with an empty answer', '[{"user":"a","assistant":""}]'],
    ['an unknown field', '[{"user":"a","assistant":"b","system":"c"}]'],
    ['a parameter given twice', ['[]', '[]']],
  ])('refuses %s', (_case, value) => {
    expect(parseHistory(value)).toHaveProperty('error');
  });
});
