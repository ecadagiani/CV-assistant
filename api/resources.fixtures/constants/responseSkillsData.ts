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
          highlight: true,
        },
      },
      B1: {
        item: {
          score: 3,
          name: 'python',
          tooltipText: 'python_tooltip',
        },
        variant: {
          score: 2,
          name: 'php',
        },
      },
    },
    links: [],
  },
];

export default SKILLS_DATA;
