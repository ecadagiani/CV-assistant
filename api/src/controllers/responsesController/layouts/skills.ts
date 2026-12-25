import type { SkillCategory } from '@cv-assistant/contract/payloads.ts';

import i18next from 'i18next';
import _ from 'lodash';
import { z } from 'zod';

import { SKILLS_DATA } from '#resources/constants/responseSkillsData.ts';

import type { SkillCategoryData } from '../../../resourceShapes.ts';

import { DEFAULT_LANGUAGE } from '../../../config.ts';
import { RESPONSE_TYPE } from '../../../constants.ts';
import { defineLayout } from './types.ts';

const skillsData: SkillCategoryData[] = SKILLS_DATA;

function getTranslatedSkills(language: string | undefined): SkillCategory[] {
  const t = i18next.getFixedT(language ?? DEFAULT_LANGUAGE, 'skills');
  return skillsData.map((category) => ({
    ...category,
    skills: _.mapValues(category.skills, ({ item, variant }) => ({
      item: { ...item, name: t(item.name), ...(item.tooltipText && { tooltipText: t(item.tooltipText) }) },
      ...(variant && { variant: { ...variant, name: t(variant.name) } }),
    })),
  }));
}

export const skills = defineLayout({
  build(_parameters, language) {
    return [{ content: getTranslatedSkills(language), type: RESPONSE_TYPE.SKILLS }];
  },
  description:
    "Displays Eden's skills as a graph: his languages, frameworks and tools by category, with his level in each. Call it when the visitor asks for his skills as a whole, not for one technology.",
  marker: () => '<skills_tree/>',
  name: 'skills',
  parametersSchema: z.strictObject({}),
});
