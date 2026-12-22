import type { SkillCategoryData } from '../../src/resourceShapes.ts';

// Skills grid shape: see src/controllers/responsesController/layouts/skills/index.ts
export const SKILLS_DATA: SkillCategoryData[] = [
  {
    key: 'languages',
    skills: {
      A1: {
        item: {
          score: 5,
          name: 'javascript',
          image: 'icons/javascript.png',
          highlight: true,
        },
      },
      B1: {
        item: {
          score: 3,
          name: 'python',
          image: 'icons/python.png',
          tooltipText: 'python_tooltip',
        },
        variant: {
          score: 2,
          name: 'php',
          image: 'icons/php.png',
        },
      },
    },
    links: [],
  },
];

export default SKILLS_DATA;
