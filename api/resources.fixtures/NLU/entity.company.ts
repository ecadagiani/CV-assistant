import type { DialogflowEntityData } from '../../src/resourceShapes.ts';

const entity: DialogflowEntityData = {
  name: 'company',
  entries: [
    { value: 'acme_robotics', synonyms: { fr: ['acme', 'acme robotics'], en: ['acme', 'acme robotics'] } },
    { value: 'globex', synonyms: { fr: ['globex'], en: ['globex'] } },
    { value: 'initech_school', synonyms: { fr: ['initech'], en: ['initech'] } },
  ],
};

export default entity;
