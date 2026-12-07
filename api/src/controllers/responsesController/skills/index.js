import i18next from 'i18next';

import { SKILLS_DATA } from '#resources/constants/responseSkillsData.js';

import { getImageUrl } from '../../../utils/files/index.ts';

function parseSkillData(skillData, t) {
  return skillData.map((category) => ({
    key: category.key,
    links: category.links,
    skills: Object.entries(category.skills).reduce((acc, [key, value]) => {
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

export function getSkillsData(userLanguage) {
  const t = (text) => i18next.t(`skills:${text}`, { lng: userLanguage });
  return parseSkillData(SKILLS_DATA, t);
}

export default getSkillsData;
