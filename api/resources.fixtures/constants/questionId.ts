import type { QuestionTriggers } from '../../src/resourceShapes.ts';

import { INTENTS } from './intents.ts';
import { PAYLOADS } from './payloads.ts';

export const QUESTION_ID = {
  Q_INITIATE: 'Q_INITIATE',
  Q_UNKNOWN: 'Q_UNKNOWN',
  Q_RESTART: 'Q_RESTART',
  Q_WELCOME: 'Q_WELCOME',
  Q_WHO_ARE_YOU: 'Q_WHO_ARE_YOU',
  Q_WHO_IS_EDEN: 'Q_WHO_IS_EDEN',
  Q_SKILLS: 'Q_SKILLS',
  Q_DEGREE: 'Q_DEGREE',
  Q_PORTFOLIO: 'Q_PORTFOLIO',
  Q_TIMELINE: 'Q_TIMELINE',
  Q_EXPERIENCES: 'Q_EXPERIENCES',
  Q_EXPERIENCE_FREELANCE: 'Q_EXPERIENCE_FREELANCE',
  Q_ACHIEVEMENTS: 'Q_ACHIEVEMENTS',
  Q_REWARDS: 'Q_REWARDS',
  Q_PRIVACY_POLICY: 'Q_PRIVACY_POLICY',
  Q_TERM_OF_USE: 'Q_TERM_OF_USE',
  Q_CONTACT_SIMPLE: 'Q_CONTACT_SIMPLE',
  Q_CONTACT_SIMPLE_CANCEL: 'Q_CONTACT_SIMPLE_CANCEL',
  Q_CONTACT_SIMPLE_SEND: 'Q_CONTACT_SIMPLE_SEND',
  Q_CHANGE_LANGUAGE: 'Q_CHANGE_LANGUAGE',
  Q_SUMMARY: 'Q_SUMMARY',
  Q_HOBBIES: 'Q_HOBBIES',
  Q_QUALITIES_DEFECT: 'Q_QUALITIES_DEFECT',
  Q_JOKE: 'Q_JOKE',
  Q_LOOKS_LIKE: 'Q_LOOKS_LIKE',
  Q_PAPER_CV: 'Q_PAPER_CV',
  Q_LIVING_REGION: 'Q_LIVING_REGION',
  Q_PRICE: 'Q_PRICE',
  Q_WORKING_CONDITIONS: 'Q_WORKING_CONDITIONS',
  Q_AVAILABILITY: 'Q_AVAILABILITY',
  Q_ALL_POSSIBILITIES: 'Q_ALL_POSSIBILITIES',
  Q_TEST: 'Q_TEST',
  Q_SOCIAL_LINKS: 'Q_SOCIAL_LINKS',
  Q_COMPANY_EXPERIENCE: 'Q_COMPANY_EXPERIENCE-',
  Q_SMALLTALK: 'Q_SMALLTALK-',
  Q_CAN_WORK_TECHNOLOGY: 'Q_CAN_WORK_TECHNOLOGY-',
  Q_DID_WORK_TECHNOLOGY: 'Q_DID_WORK_TECHNOLOGY-',
} as const;

export const makeQuestionIdCompanyExperience = (company: string | undefined): string =>
  QUESTION_ID.Q_COMPANY_EXPERIENCE + String(company);
export const makeQuestionIdSmalltalk = (intentName: string): string =>
  // slice to remove 'smalltalk.'
  QUESTION_ID.Q_SMALLTALK + intentName.slice(INTENTS.SMALLTALKS_PREFIX.length);
export const makeQuestionIdCanWorkTechnology = (technology: string | undefined): string =>
  QUESTION_ID.Q_CAN_WORK_TECHNOLOGY + String(technology);
export const makeQuestionIdDidWorkTechnology = (technology: string | undefined): string =>
  QUESTION_ID.Q_DID_WORK_TECHNOLOGY + String(technology);

export const QUESTION_ID_MAP: Record<string, QuestionTriggers> = {
  [QUESTION_ID.Q_WELCOME]: {
    intents: [INTENTS.WELCOME],
    payloads: [],
  },
  [QUESTION_ID.Q_RESTART]: {
    intents: [INTENTS.A_RESTART],
    payloads: [],
  },
  [QUESTION_ID.Q_WHO_ARE_YOU]: {
    intents: [INTENTS.Q_WHO_ARE_YOU],
    payloads: [],
  },
  [QUESTION_ID.Q_WHO_IS_EDEN]: {
    intents: [INTENTS.Q_WHO_IS_EDEN],
    payloads: [PAYLOADS.WHO_IS_EDEN],
  },
  [QUESTION_ID.Q_SKILLS]: {
    intents: [INTENTS.Q_SKILLS],
    payloads: [PAYLOADS.SKILLS],
  },
  [QUESTION_ID.Q_DEGREE]: {
    intents: [INTENTS.Q_DEGREE],
    payloads: [PAYLOADS.DEGREE],
  },
  [QUESTION_ID.Q_PORTFOLIO]: {
    intents: [INTENTS.Q_PORTFOLIO],
    payloads: [],
  },
  [QUESTION_ID.Q_TIMELINE]: {
    intents: [INTENTS.Q_TIMELINE],
    payloads: [],
  },
  [QUESTION_ID.Q_EXPERIENCES]: {
    intents: [INTENTS.Q_EXPERIENCES],
    payloads: [PAYLOADS.EXPERIENCE],
  },
  [QUESTION_ID.Q_EXPERIENCE_FREELANCE]: {
    intents: [INTENTS.Q_EXPERIENCE_FREELANCE],
    payloads: [],
  },
  [QUESTION_ID.Q_ACHIEVEMENTS]: {
    intents: [INTENTS.Q_ACHIEVEMENTS, INTENTS.Q_PROJECTS],
    payloads: [],
  },
  [QUESTION_ID.Q_REWARDS]: {
    intents: [INTENTS.Q_REWARDS],
    payloads: [PAYLOADS.REWARDS],
  },
  [QUESTION_ID.Q_PRIVACY_POLICY]: {
    intents: [INTENTS.Q_PRIVACY_POLICY],
    payloads: [PAYLOADS.PRIVACY_POLICY],
  },
  [QUESTION_ID.Q_TERM_OF_USE]: {
    intents: [INTENTS.Q_TERM_OF_USE],
    payloads: [PAYLOADS.TERM_OF_USE],
  },
  [QUESTION_ID.Q_CONTACT_SIMPLE]: {
    intents: [INTENTS.Q_CONTACT_SIMPLE],
    payloads: [PAYLOADS.CONTACT_SIMPLE],
  },
  [QUESTION_ID.Q_CHANGE_LANGUAGE]: {
    intents: [INTENTS.Q_CHANGE_LANGUAGE],
    payloads: [PAYLOADS.CHANGE_LANGUAGE],
  },
  [QUESTION_ID.Q_SUMMARY]: {
    intents: [INTENTS.Q_SUMMARY],
    payloads: [PAYLOADS.SUMMARY],
  },
  [QUESTION_ID.Q_HOBBIES]: {
    intents: [INTENTS.Q_HOBBIES],
    payloads: [PAYLOADS.HOBBIES],
  },
  [QUESTION_ID.Q_QUALITIES_DEFECT]: {
    intents: [INTENTS.Q_QUALITIES_DEFECT],
    payloads: [PAYLOADS.QUALITIES_DEFECT],
  },
  [QUESTION_ID.Q_JOKE]: {
    intents: [INTENTS.Q_JOKE],
    payloads: [PAYLOADS.JOKE],
  },
  [QUESTION_ID.Q_LOOKS_LIKE]: {
    intents: [INTENTS.Q_LOOKS_LIKE],
    payloads: [],
  },
  [QUESTION_ID.Q_PAPER_CV]: {
    intents: [INTENTS.Q_PAPER_CV],
    payloads: [PAYLOADS.PDF_CV],
  },
  [QUESTION_ID.Q_LIVING_REGION]: {
    intents: [INTENTS.Q_LIVING_REGION],
    payloads: [],
  },
  [QUESTION_ID.Q_PRICE]: {
    intents: [INTENTS.Q_PRICE],
    payloads: [PAYLOADS.PRICING],
  },
  [QUESTION_ID.Q_WORKING_CONDITIONS]: {
    intents: [INTENTS.Q_WORKING_CONDITIONS],
    payloads: [PAYLOADS.WORKING_CONDITIONS],
  },
  [QUESTION_ID.Q_AVAILABILITY]: {
    intents: [INTENTS.Q_AVAILABILITY],
    payloads: [],
  },
  [QUESTION_ID.Q_ALL_POSSIBILITIES]: {
    intents: [],
    payloads: [PAYLOADS.ALL_POSSIBILITIES],
  },
  [QUESTION_ID.Q_TEST]: {
    intents: [INTENTS.TEST],
    payloads: [],
  },
  [QUESTION_ID.Q_SOCIAL_LINKS]: {
    intents: [INTENTS.Q_SOCIAL_LINKS],
    payloads: [PAYLOADS.SOCIAL_LINKS],
  },
};

export default QUESTION_ID;
