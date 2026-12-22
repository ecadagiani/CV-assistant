import { beforeAll, describe, expect, it } from 'vitest';

import { RESPONSE_TYPE } from '../../../../constants.ts';
import initI18n from '../../../../infra/i18n/index.ts';
import { companyExperience } from './index.ts';

beforeAll(async () => {
  await initI18n();
});

describe('companyExperience', () => {
  it('shows the cards of the company, with their kind', () => {
    expect(companyExperience.build({ company: 'acme_robotics' }, 'fr')).toMatchObject([
      { content: { id: 'acme_robotics_job', kind: 'work' }, noScroll: true, type: RESPONSE_TYPE.EVENT },
    ]);
  });

  it('offers only the companies that have a card', () => {
    expect(companyExperience.parameters.shape.company.options).toStrictEqual(['acme_robotics']);
  });
});
