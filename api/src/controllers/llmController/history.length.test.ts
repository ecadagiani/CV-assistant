import { describe, expect, it, vi } from 'vitest';

import { textMessage } from '../../../test/helpers/chatFakes.ts';
import { SETTINGS } from '../../../test/helpers/fakeSettings.ts';
import { getSettings } from '../settingController/index.ts';
import { getHistory } from './history.ts';

const CLIMBING = textMessage('Hobbies?', {
  responseId: 'R_HOBBIES',
  responses: [{ content: 'Robin climbs every weekend.', type: 'TEXT_RESPONSE' }],
});

describe('getHistory, for the length of the answers', () => {
  it.each([
    ['TEXT_RESPONSE', 'Robin climbs every weekend.', 'Robin climbs...'],
    ['LLM_RESPONSE', { text: 'Robin climbs every weekend.' }, 'Robin climbs...'],
    ['EVENT', { text: 'Robin climbs every weekend.', title: 'Acme' }, '<event(Acme)>Robin climbs...</event>'],
    ['TEXT_WITH_IMAGE', { text: 'Robin climbs every weekend.' }, 'Robin climbs...'], // only in old conversations
  ] as const)(
    'should cut a %s when it is longer than LLM_PREVIOUS_MESSAGE_MAX_LENGTH',
    async (type, content, assistant) => {
      vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_PREVIOUS_MESSAGE_MAX_LENGTH: 10 });
      const message = textMessage('Hobbies?', { responseId: 'R_LLM', responses: [{ content, type }] });

      expect(await getHistory([message], 'en')).toStrictEqual([{ assistant, user: 'Hobbies?' }]);
    },
  );

  it.each([
    ['1 exchange', [CLIMBING], ['Robin climbs every weekend.']],
    ['2 exchanges', [CLIMBING, CLIMBING], ['Robin climbs...', 'Robin climbs every weekend.']],
    [
      '3 exchanges',
      [CLIMBING, CLIMBING, CLIMBING],
      ['Robin climbs...', 'Robin climbs...', 'Robin climbs every weekend.'],
    ],
  ])('should shorten every answer but the last one when the conversation has %s', async (_count, messages, answers) => {
    vi.mocked(getSettings).mockResolvedValue({
      ...SETTINGS,
      LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH: 10,
      LLM_PREVIOUS_MESSAGES_MAX: 3,
      LLM_PREVIOUS_MESSAGES_SUMMARIZED: 2, // so 1 stays whole, the most recent
    });

    const history = await getHistory(messages, 'en');

    expect(history.map(({ assistant }) => assistant)).toStrictEqual(answers);
  });

  it('should shorten every answer when LLM_PREVIOUS_MESSAGES_SUMMARIZED is over LLM_PREVIOUS_MESSAGES_MAX', async () => {
    vi.mocked(getSettings).mockResolvedValue({
      ...SETTINGS,
      LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH: 10,
      LLM_PREVIOUS_MESSAGES_MAX: 1,
      LLM_PREVIOUS_MESSAGES_SUMMARIZED: 2,
    });

    const history = await getHistory([CLIMBING], 'en');

    expect(history).toStrictEqual([{ assistant: 'Robin climbs...', user: 'Hobbies?' }]);
  });

  it('should leave only the title of an event when its place is shortened', async () => {
    vi.mocked(getSettings).mockResolvedValue({
      ...SETTINGS,
      LLM_PREVIOUS_MESSAGES_MAX: 1,
      LLM_PREVIOUS_MESSAGES_SUMMARIZED: 1,
    });
    const message = textMessage('Acme?', {
      responseId: 'R_COMPANY_EXPERIENCE-acme_robotics',
      responses: [{ content: { text: 'Robots for all.', title: 'Acme' }, type: 'EVENT' }],
    });

    expect(await getHistory([message], 'en')).toStrictEqual([{ assistant: '<event(Acme)/>', user: 'Acme?' }]);
  });
});
