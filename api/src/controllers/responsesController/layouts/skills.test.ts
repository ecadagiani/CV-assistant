import { beforeAll, describe, expect, it } from 'vitest';

import { initI18n } from '../../../infra/i18n.ts';
import { skills } from './skills.ts';

beforeAll(async () => {
  await initI18n();
});

describe('skills', () => {
  it('should translate the names and the tooltips of the grid', () => {
    const responses = skills.build({}, 'fr');

    expect(responses).toStrictEqual([
      {
        content: [
          {
            key: 'languages',
            links: [],
            skills: {
              A1: { item: { highlight: true, name: 'JavaScript', score: 5 } },
              B1: {
                item: { name: 'Python', score: 3, tooltipText: 'Utilisé pour des scripts' },
                variant: { name: 'PHP', score: 2 },
              },
            },
          },
        ],
        type: 'SKILLS',
      },
    ]);
  });
});
