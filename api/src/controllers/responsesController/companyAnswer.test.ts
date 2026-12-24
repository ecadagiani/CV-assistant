import { beforeAll, describe, expect, it, vi } from 'vitest';

import { initI18n } from '../../infra/i18n.ts';
import { getCompanyAnswer } from './companyAnswer.ts';
import { companyExperience } from './layouts/companyExperience.ts';

beforeAll(async () => {
  await initI18n();
});

describe('getCompanyAnswer', () => {
  it('should introduce the card of the company', () => {
    const answer = getCompanyAnswer({ language: 'en', parameters: { company: { stringValue: 'acme_robotics' } } });

    expect(answer).toMatchObject([
      { content: 'Here is the experience at Acme Robotics.', type: 'TEXT_RESPONSE' },
      { content: { id: 'acme_robotics_job', title: 'Acme Robotics' }, type: 'EVENT' },
    ]);
  });

  it('should introduce several cards in the plural', () => {
    vi.spyOn(companyExperience, 'build').mockReturnValue([{ type: 'RESTART' }, { type: 'RESTART' }]);

    const [introduction] = getCompanyAnswer({
      language: 'en',
      parameters: { company: { stringValue: 'acme_robotics' } },
    });

    expect(introduction).toStrictEqual({
      content: 'Here are the experiences at Acme Robotics.',
      type: 'TEXT_RESPONSE',
    });
  });

  it('should say that a company without card has no experience to show', () => {
    const answer = getCompanyAnswer({ language: 'en', parameters: { company: { stringValue: 'initech_school' } } });

    expect(answer).toStrictEqual([{ content: 'No experience at Initech School.', type: 'TEXT_RESPONSE' }]);
  });

  it.each([
    ['the visitor names none', { parameters: null }],
    ['the resources lack the one of the visitor', { parameters: { company: { stringValue: 'hooli' } } }],
  ])('should name no company when %s', (_case, message) => {
    const answer = getCompanyAnswer({ language: 'en', ...message });

    expect(answer).toStrictEqual([{ content: 'No experience at this company.', type: 'TEXT_RESPONSE' }]);
  });
});
