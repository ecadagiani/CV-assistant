import { beforeAll, describe, expect, it, vi } from 'vitest';

import { fakeContext, fakeMessage, payloadMessage } from '../../../test/helpers/chatFakes.ts';
import { initI18n } from '../../infra/i18n.ts';
import { setResponses } from './setResponses.ts';

beforeAll(initI18n);

describe('setResponses', () => {
  it('should build the prepared answer in the language of the message', async () => {
    const message = fakeMessage({ language: 'fr', responseId: 'R_HOBBIES' });

    await setResponses(fakeContext({ message }), vi.fn());

    expect(message.responses).toStrictEqual([{ content: 'Robin aime la randonnée fictive.', type: 'TEXT_RESPONSE' }]);
  });

  it('should present the company that the response id names', async () => {
    const message = payloadMessage('company_experience-acme_robotics', {
      responseId: 'R_COMPANY_EXPERIENCE-acme_robotics',
    });

    await setResponses(fakeContext({ message }), vi.fn());

    expect(message.responses).toMatchObject([
      { content: 'Here is the experience at Acme Robotics.', type: 'TEXT_RESPONSE' },
      { content: { id: 'acme_robotics_job' }, type: 'EVENT' },
    ]);
  });

  it('should build nothing when the page is opened again', async () => {
    const message = fakeMessage({ responseId: 'R_EMPTY' });

    await setResponses(fakeContext({ message }), vi.fn());

    expect(message.responses).toStrictEqual([]);
  });

  it('should build the fallback when no answer is prepared for the response id', async () => {
    const message = fakeMessage({ responseId: 'R_NOT_AN_ID' });

    await setResponses(fakeContext({ message }), vi.fn());

    expect(message.responses).toStrictEqual([{ content: 'I did not understand.', type: 'TEXT_RESPONSE' }]);
  });
});
