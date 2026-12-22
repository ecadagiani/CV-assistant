import type { SkillCategory } from '@cv-assistant/contract/payloads.ts';

import i18next from 'i18next';
import { z } from 'zod';

import { SKILLS_DATA } from '#resources/constants/responseSkillsData.ts';

import type { SkillCategoryData } from '../../../../resourceShapes.ts';

import { DEFAULT_LANGUAGE } from '../../../../config/index.ts';
import { RESPONSE_TYPE } from '../../../../constants.ts';
import { getImageUrl } from '../../../../utils/files/index.ts';
import { defineLayout } from '../types.ts';

const skillsData: SkillCategoryData[] = SKILLS_DATA;

function parseSkillData(skillData: SkillCategoryData[], t: (text: string) => string): SkillCategory[] {
  return skillData.map((category) => ({
    key: category.key,
    links: category.links,
    skills: Object.entries(category.skills).reduce<SkillCategory['skills']>((acc, [key, value]) => {
      acc[key] = {
        item: {
          ...value.item,
          image: getImageUrl(value.item.image),
          name: t(value.item.name),
          ...(value.item.tooltipText && { tooltipText: t(value.item.tooltipText) }),
        },
        ...(value.variant && {
          variant: {
            ...value.variant,
            image: getImageUrl(value.variant.image),
            name: t(value.variant.name),
          },
        }),
      };
      return acc;
    }, {}),
  }));
}

export const skills = defineLayout({
  build(_parameters, language) {
    const t = (text: string): string => i18next.t(`skills:${text}`, { lng: language ?? DEFAULT_LANGUAGE });
    return [{ content: parseSkillData(skillsData, t), type: RESPONSE_TYPE.SKILLS }];
  },
  description:
    "Displays Eden's skills as a graph: his languages, frameworks and tools by category, with his level in each. Call it when the visitor asks for his skills as a whole, not for one technology.",
  marker: () => '<skills_tree/>',
  name: 'skills',
  parameters: z.strictObject({}),
});
