import type { SkillCategory } from '@cv-assistant/contract/payloads.ts';

import i18next from 'i18next';

import { SKILLS_DATA } from '#resources/constants/responseSkillsData.ts';

import type { SkillCategoryData } from '../../../resourceShapes.ts';

import { DEFAULT_LANGUAGE } from '../../../config/index.ts';
import { getImageUrl } from '../../../utils/files/index.ts';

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

export function getSkillsData(userLanguage: string | undefined): SkillCategory[] {
  const t = (text: string): string => i18next.t(`skills:${text}`, { lng: userLanguage ?? DEFAULT_LANGUAGE });
  return parseSkillData(skillsData, t);
}

export default getSkillsData;
