import type { ButtonData } from '../../src/resourceShapes.ts';

import { PAYLOADS } from './payloads.ts';

export const BUTTONS = {
  SUMMARY: {
    text: 'summary',
    payload: PAYLOADS.SUMMARY,
  },
  EXPERIENCE: {
    text: 'experience',
    payload: PAYLOADS.EXPERIENCE,
  },
  SKILLS: {
    text: 'skills',
    payload: PAYLOADS.SKILLS,
  },
  DEGREE: {
    text: 'degree',
    payload: PAYLOADS.DEGREE,
  },
  WHO_IS_EDEN: {
    text: 'who_is_eden',
    payload: PAYLOADS.WHO_IS_EDEN,
  },
  REWARDS: {
    text: 'rewards',
    payload: PAYLOADS.REWARDS,
  },
  HOBBIES: {
    text: 'hobbies',
    payload: PAYLOADS.HOBBIES,
  },
  QUALITIES_DEFECT: {
    text: 'qualities_defect',
    payload: PAYLOADS.QUALITIES_DEFECT,
  },
  CONTACT_SIMPLE: {
    text: 'contact_simple',
    payload: PAYLOADS.CONTACT_SIMPLE,
  },
  PDF_CV: {
    text: 'give_pdf',
    payload: PAYLOADS.PDF_CV,
  },
  PRICING: {
    text: 'pricing',
    payload: PAYLOADS.PRICING,
  },
  WORKING_CONDITIONS: {
    text: 'working_conditions',
    payload: PAYLOADS.WORKING_CONDITIONS,
  },
  ALL_POSSIBILITIES: {
    text: 'all_possibilities',
    payload: PAYLOADS.ALL_POSSIBILITIES,
  },
  SOCIAL_LINKS: {
    text: 'social_links',
    payload: PAYLOADS.SOCIAL_LINKS,
  },
  JOKE: {
    text: 'joke',
    payload: PAYLOADS.JOKE,
  },
} as const satisfies Record<string, ButtonData>;

export default BUTTONS;
