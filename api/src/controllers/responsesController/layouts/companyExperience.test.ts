import { beforeAll, describe, expect, it } from 'vitest';

import { initI18n } from '../../../infra/i18n.ts';
import { companyExperience } from './companyExperience.ts';

beforeAll(async () => {
  await initI18n();
});

describe('companyExperience', () => {
  it('should show the cards of the company', () => {
    const responses = companyExperience.build({ company: 'acme_robotics' }, 'fr');

    expect(responses).toMatchObject([{ content: { id: 'acme_robotics_job', kind: 'work' }, type: 'EVENT' }]);
  });

  it('should show nothing for a company whose events have no card', () => {
    const responses = companyExperience.build({ company: 'initech_school' }, 'fr');

    expect(responses).toStrictEqual([]);
  });

  it('should offer to the LLM only the companies that have a card', () => {
    expect(companyExperience.parametersSchema.shape.company.options).toStrictEqual(['acme_robotics']);
  });
});
