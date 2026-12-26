import { beforeAll, describe, expect, it } from 'vitest';

import RESPONSE_DATA from '#resources/constants/responsesData.ts';

import { initI18n } from '../../infra/i18n.ts';
import { buildPreparedAnswer } from './preparedAnswer.ts';

beforeAll(async () => {
  await initI18n();
});

describe('buildPreparedAnswer', () => {
  it.each([
    ['fr', 'Robin aime la randonnée fictive.'],
    ['en', 'Robin enjoys fictional hiking.'],
    [undefined, 'Robin enjoys fictional hiking.'],
  ])('should answer a message in %s with a text of its language', (language, content) => {
    const answer = buildPreparedAnswer('R_HOBBIES', { language });

    expect(answer).toStrictEqual([{ content, type: 'TEXT_RESPONSE' }]);
  });

  it('should greet the visitor in both languages', () => {
    const [greeting] = buildPreparedAnswer('R_FIRST_WELCOME', { language: 'en' });

    expect(greeting).toStrictEqual({
      content: {
        en: 'Hello, I am the assistant of Robin Example, a fictional developer used for tests.',
        fr: "Bonjour, je suis l'assistant de Robin Example, un développeur fictif utilisé pour les tests.",
      },
      type: 'TEXT_RESPONSE',
    });
  });

  it('should tell the page to restart', () => {
    const answer = buildPreparedAnswer('R_RESTART', { language: 'en' });

    expect(answer).toStrictEqual([{ content: "Let's start again.", type: 'TEXT_RESPONSE' }, { type: 'RESTART' }]);
  });

  it('should show a layout between the texts that present it', () => {
    const answer = buildPreparedAnswer('R_DEGREE', { language: 'en' });

    expect(answer).toMatchObject([
      { content: 'Here are the degrees.', type: 'TEXT_RESPONSE' },
      { content: { events: [{ id: 'initech_degree' }] }, type: 'TIMELINE' },
      { content: 'Ask me about one event.', type: 'TEXT_RESPONSE' },
    ]);
  });

  it('should answer with the experience of the company that the message names', () => {
    const answer = buildPreparedAnswer('R_COMPANY_EXPERIENCE-', {
      language: 'en',
      parameters: { company: { stringValue: 'initech_school' } },
    });

    expect(answer).toStrictEqual([{ content: 'No experience at Initech School.', type: 'TEXT_RESPONSE' }]);
  });

  it('should refuse an unknown response id', () => {
    expect(() => buildPreparedAnswer('R_NOT_AN_ID', {})).toThrow('Unknown response id: R_NOT_AN_ID');
  });

  it('should refuse a type of response that it cannot build', () => {
    RESPONSE_DATA['R_UNKNOWN_TYPE'] = { responses: [{ type: 'NOT_A_TYPE' } as never] };

    expect(() => buildPreparedAnswer('R_UNKNOWN_TYPE', {})).toThrow('Unknown response template: {"type":"NOT_A_TYPE"}');
  });
});
