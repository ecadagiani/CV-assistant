import { describe, expect, it } from 'vitest';

import { parsePopulateBody, parseResponseQuery } from './requests.ts';

describe('parsePopulateBody', () => {
  it('should turn every option off when the body gives only the knowledges', () => {
    expect(parsePopulateBody({ knowledges: [{ key: 'hobbies', text: 'Robin hikes.' }] })).toStrictEqual({
      deleteMissing: false,
      forceEmbedding: false,
      knowledges: [{ key: 'hobbies', text: 'Robin hikes.' }],
      updateIfTextChanged: false,
    });
  });

  it('should read the options', () => {
    const body = {
      deleteMissing: true,
      forceEmbedding: true,
      knowledges: [{ key: 'hobbies', text: 'Robin hikes.' }],
      updateIfTextChanged: true,
    };

    expect(parsePopulateBody(body)).toStrictEqual(body);
  });

  // Express 5 leaves the body undefined when the request has none
  it.each([[undefined], [{}], [{ knowledges: [] }], [{ knowledges: 'not a list' }]])(
    'should refuse the body %j, which holds no knowledge',
    (body) => {
      expect(parsePopulateBody(body)).toStrictEqual({ error: 'Invalid knowledges' });
    },
  );

  it.each([
    [{ key: 'job' }],
    [{ text: 'A text.' }],
    [{ key: 'job', text: '' }],
    [{ key: '', text: 'A text.' }],
    [null],
  ])('should tell where the knowledge %j is, which lacks a key or a text', (knowledge) => {
    expect(parsePopulateBody({ knowledges: [{ key: 'hobbies', text: 'Robin hikes.' }, knowledge] })).toStrictEqual({
      error: 'Invalid knowledge, at index: 1',
    });
  });

  it.each(['true', 'false', 1, null])(
    'should refuse deleteMissing when it is %j, since it deletes',
    (deleteMissing) => {
      const body = { deleteMissing, knowledges: [{ key: 'hobbies', text: 'Robin hikes.' }] };

      expect(parsePopulateBody(body)).toStrictEqual({ error: 'Invalid deleteMissing, a boolean expected' });
    },
  );
});

describe('parseResponseQuery', () => {
  it('should read the history as JSON and the limits as numbers', () => {
    const query = {
      history: '[{"assistant":"Hiking.","user":"His hobbies?"}]',
      knowledgeCount: '3',
      knowledgeMaxDistance: '0.4',
      model: 'anthropic:claude-test',
      prompt: 'A prompt.',
      question: 'Why?',
    };

    expect(parseResponseQuery(query)).toStrictEqual({
      history: [{ assistant: 'Hiking.', user: 'His hobbies?' }],
      knowledgeCount: 3,
      knowledgeMaxDistance: 0.4,
      model: 'anthropic:claude-test',
      prompt: 'A prompt.',
      question: 'Why?',
    });
  });

  it.each(['', ' '])('should leave out the parameters that are %j, so that the settings apply', (blank) => {
    const query = {
      history: blank,
      knowledgeCount: blank,
      knowledgeMaxDistance: blank,
      model: blank,
      prompt: blank,
      question: 'Why?',
    };

    expect(parseResponseQuery(query)).toStrictEqual({
      history: undefined,
      knowledgeCount: undefined,
      knowledgeMaxDistance: undefined,
      model: undefined,
      prompt: undefined,
      question: 'Why?',
    });
  });

  it('should keep a maximum distance of 0, which turns the filter off', () => {
    expect(parseResponseQuery({ knowledgeMaxDistance: '0', question: 'Why?' })).toMatchObject({
      knowledgeMaxDistance: 0,
    });
  });

  // an array is a parameter given twice, as Express reads it
  it.each([undefined, '', ['Why?', 'Who?']])('should refuse the question %j', (question) => {
    expect(parseResponseQuery({ question })).toStrictEqual({ error: 'Invalid text' });
  });

  // 1e21 is an integer that JavaScript writes with an exponent
  it.each(['0', 'abc', '-2', '1.5', '1e21', ['1', '2']])('should refuse the count %j', (knowledgeCount) => {
    expect(parseResponseQuery({ knowledgeCount, question: 'Why?' })).toStrictEqual({
      error: 'Invalid knowledgeCount, a positive integer',
    });
  });

  it.each(['abc', '-1', ['1', '2']])('should refuse the maximum distance %j', (knowledgeMaxDistance) => {
    expect(parseResponseQuery({ knowledgeMaxDistance, question: 'Why?' })).toStrictEqual({
      error: 'Invalid knowledgeMaxDistance, a number of 0 or more (0 turns the filter off)',
    });
  });

  it.each([
    ['a text that is not JSON', 'His hobbies?'],
    ['an object', '{"user":"a","assistant":"b"}'],
    ['an exchange without answer', '[{"user":"a"}]'],
    ['an exchange with an empty answer', '[{"user":"a","assistant":""}]'],
    ['an unknown field', '[{"user":"a","assistant":"b","system":"c"}]'],
    ['a parameter given twice', ['[]', '[]']],
  ])('should refuse as history %s', (_case, history) => {
    expect(parseResponseQuery({ history, question: 'Why?' })).toStrictEqual({
      error: 'Invalid history, the JSON of a list of { "user", "assistant" } texts',
    });
  });
});
