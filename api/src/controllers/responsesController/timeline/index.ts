import i18next from 'i18next';

import TIMELINE_DATA from '#resources/constants/responseTimelineData.js';

import type { TimelineData } from '../../../resourceShapes.ts';

import { DEFAULT_LANGUAGE } from '../../../config/index.ts';
import { getImageUrl } from '../../../utils/files/index.ts';

const timelineData: TimelineData = TIMELINE_DATA;

/**
 * The timeline of the resources, translated, with the URLs of its images.
 * An event keeps its other keys (its categories, its company, its technologies).
 */
export function getTimelineData(userLanguage: string | undefined): TimelineData {
  function t(text: string): string {
    return i18next.t(`timeline:${text}`, { lng: userLanguage ?? DEFAULT_LANGUAGE });
  }
  function tSkills(text: string): string {
    return i18next.t(`skills:${text}`, { lng: userLanguage ?? DEFAULT_LANGUAGE });
  }

  return {
    events: timelineData.events.map((event) => {
      return {
        ...event,
        captures: event.captures?.map((capture) => getImageUrl(capture)),
        icon: event.icon ? getImageUrl(event.icon) : undefined,
        iconAlt: event.iconAlt ? t(event.iconAlt) : undefined,
        skills: event.skills?.map((skill) => ({
          ...skill,
          icon: getImageUrl(skill.icon),
          iconOutlined: skill.iconOutlined ? getImageUrl(skill.iconOutlined) : undefined,
          name: tSkills(skill.name),
          text: skill.text ? t(skill.text) : undefined,
        })),
        summarizedText: event.summarizedText ? t(event.summarizedText) : undefined,
        text: t(event.text),
        title: t(event.title),
        titleLine: event.titleLine ? t(event.titleLine) : undefined,
      };
    }),
    params: timelineData.params,
  };
}

function getTimelineMessage(userLanguage: string | undefined, categories: string[] = []): TimelineData {
  const timeline = getTimelineData(userLanguage);
  if (categories.length > 0) {
    timeline.events = timeline.events.filter((event) =>
      event.categories.some((category) => categories.includes(category)),
    );
  }
  return timeline;
}

export default getTimelineMessage;
