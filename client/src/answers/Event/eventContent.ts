/** What a card shows of an event, and what is left to its detail. */
import type { EventSkill, TimelineEvent } from '@cv-assistant/contract/payloads.ts';

/** A name of several words stays on one line, in a row of names. */
const toName = ({ name }: EventSkill) => name.replaceAll(' ', '\u00A0');

/** The skills of an event: those whose part in the work is known, and the names of the others. */
export function splitSkills({ skills = [], withSkillsDetails = true }: TimelineEvent) {
  const isDetailed = ({ text, usageRatio }: EventSkill) => withSkillsDetails && (!!text || !!usageRatio);
  return {
    names: skills.filter((skill) => !isDetailed(skill)).map(toName),
    shares: skills.filter(isDetailed),
  };
}

const NB_CARD_SKILLS = 6;
/** One row of thumbnails. */
export const NB_CARD_CAPTURES = 3;

/** The skills on a card: up to six names, else five and how many are left. */
export function toCardSkills({ skills = [] }: TimelineEvent): string[] {
  const names = skills.map(toName);
  if (names.length <= NB_CARD_SKILLS) return names;
  return [...names.slice(0, NB_CARD_SKILLS - 1), `+${names.length - NB_CARD_SKILLS + 1}`];
}

/** Whether the detail of an event holds more than its card, which may also cut the end of the text. */
export function hasMoreThanCard(event: TimelineEvent): boolean {
  const { captures = [], skills = [], summarizedText, withEventDetail = true } = event;
  const isDetailed = !!summarizedText || splitSkills(event).shares.length > 0;
  return (withEventDetail && isDetailed) || captures.length > NB_CARD_CAPTURES || skills.length > NB_CARD_SKILLS;
}
