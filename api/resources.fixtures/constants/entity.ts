import type { CompanyEntityData } from '../../src/resourceShapes.ts';

// Fictional companies and school of the test character.
export const COMPANY_ENTITY = {
  name: ['company'],
  values: {
    acme_robotics: { value: 'acme_robotics', title: 'Acme Robotics' },
    globex: { value: 'globex', title: 'Globex' },
    initech_school: { value: 'initech_school', title: 'Initech School' },
  },
} satisfies CompanyEntityData;
