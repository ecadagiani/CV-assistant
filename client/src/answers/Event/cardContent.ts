/** What the card of an event shows, and what it leaves to the dialog. */
import type { EventSkill, TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import { joinFacts } from 'src/utils/joinFacts';

const MAX_CARD_SKILLS = 6;
/** One row of thumbnails. */
export const MAX_CARD_CAPTURES = 3;

/** With no-break spaces, so that a line never ends inside a name. */
const getName = ({ name }: EventSkill) => name.replaceAll(' ', '\u00A0');

/** Up to six skills, else the first five and how many are left. */
export function getCardSkills({ skills = [] }: TimelineEvent): string {
  const names = skills.map(getName);
  if (names.length <= MAX_CARD_SKILLS) return joinFacts(names);
  const shown = names.slice(0, MAX_CARD_SKILLS - 1);
  return joinFacts([...shown, `+${names.length - shown.length}`]);
}

/** The skills of the dialog: those with a share of the work or a text, then the names of the others. */
export function splitSkills({ skills = [], withSkillsDetails = true }: TimelineEvent) {
  const isDetailed = ({ text, usageRatio }: EventSkill) => withSkillsDetails && (!!text || !!usageRatio);
  const others = skills.filter((skill) => !isDetailed(skill));
  return { detailed: skills.filter(isDetailed), otherNames: joinFacts(others.map(getName)) };
}

/** Whether the dialog says more than the card. A compact card shows neither the site nor the screenshots. */
export function hasMoreThanCard(event: TimelineEvent, { isCompact }: { isCompact: boolean }): boolean {
  const { captures = [], projectLink, skills = [], summarizedText, withEventDetail = true } = event;
  const hasDetail = withEventDetail && (!!summarizedText || splitSkills(event).detailed.length > 0);
  const hasMoreMedia = isCompact ? captures.length > 0 || !!projectLink : captures.length > MAX_CARD_CAPTURES;
  return hasDetail || hasMoreMedia || skills.length > MAX_CARD_SKILLS;
}
