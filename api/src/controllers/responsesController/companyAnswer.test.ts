import { beforeAll, describe, expect, it, vi } from 'vitest';

import { initI18n } from '../../infra/i18n.ts';
import { buildCompanyAnswer } from './companyAnswer.ts';
import { companyExperience } from './layouts/companyExperience.ts';

beforeAll(async () => {
  await initI18n();
});

describe('buildCompanyAnswer', () => {
  it('should introduce the card of the company', () => {
    const answer = buildCompanyAnswer({ language: 'en', parameters: { company: { stringValue: 'acme_robotics' } } });

    expect(answer).toMatchObject([
      { content: 'Here is the experience at Acme Robotics.', type: 'TEXT_RESPONSE' },
      { content: { id: 'acme_robotics_job', title: 'Acme Robotics' }, type: 'EVENT' },
    ]);
  });

  it('should introduce several cards in the plural', () => {
    vi.spyOn(companyExperience, 'build').mockReturnValue([
      {
        content: { id: 'first_job', start: '2020-01-01', text: 'A robot arm.', title: 'Acme Robotics' },
        type: 'EVENT',
      },
      {
        content: { id: 'second_job', start: '2023-01-01', text: 'A robot dog.', title: 'Acme Robotics' },
        type: 'EVENT',
      },
    ]);

    const [introduction] = buildCompanyAnswer({
      language: 'en',
      parameters: { company: { stringValue: 'acme_robotics' } },
    });

    expect(introduction).toStrictEqual({
      content: 'Here are the experiences at Acme Robotics.',
      type: 'TEXT_RESPONSE',
    });
  });

  it('should say that a company without card has no experience to show', () => {
    const answer = buildCompanyAnswer({ language: 'en', parameters: { company: { stringValue: 'initech_school' } } });

    expect(answer).toStrictEqual([{ content: 'No experience at Initech School.', type: 'TEXT_RESPONSE' }]);
  });

  it.each([
    ['the visitor names none', { parameters: null }],
    ['the resources lack the one of the visitor', { parameters: { company: { stringValue: 'hooli' } } }],
  ])('should name no company when %s', (_case, message) => {
    const answer = buildCompanyAnswer({ language: 'en', ...message });

    expect(answer).toStrictEqual([{ content: 'No experience at this company.', type: 'TEXT_RESPONSE' }]);
  });
});
