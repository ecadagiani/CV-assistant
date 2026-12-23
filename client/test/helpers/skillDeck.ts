import type { SkillCategory, SkillItem } from '@cv-assistant/contract/payloads.ts';

/** The longest text of a skill. */
export const LONG_TEXT =
  'Kneaded by hand, left to rise for a whole night, and baked before the first guests come down the stairs.';

const item = (name: string, score: number, rest: Partial<SkillItem> = {}): SkillItem => ({
  image: '',
  name,
  score,
  ...rest,
});

/** Three fictional cards of skills, of different sizes. The longest names just fit in the box of a small phone. */
export const SKILL_DECK: SkillCategory[] = [
  {
    key: 'kitchen',
    links: [
      { from: 'A1', to: 'A2' },
      { from: 'A1', to: 'B2' },
      { from: 'C2', to: 'B3' },
    ],
    skills: {
      A1: { item: item('Cooking', 4, { highlight: true }) },
      A2: { item: item('Bread', 4, { tooltipText: LONG_TEXT }), variant: item('Sourdough', 2) },
      B2: { item: item('Knives', 3) },
      B3: { item: item('Confectionery', 2) },
      C2: { item: item('Soups', 5) },
      C3: { item: item('Smoked herring', 1) },
    },
  },
  {
    key: 'cellar',
    links: [{ from: 'A1', to: 'A2' }],
    skills: { A1: { item: item('Wine', 2, { highlight: true }) }, A2: { item: item('Cheese', 5) } },
  },
  {
    key: 'garden',
    links: [],
    skills: { A1: { item: item('Garden', 3, { highlight: true }) }, B1: { item: item('Beekeeping', 1) } },
  },
];
