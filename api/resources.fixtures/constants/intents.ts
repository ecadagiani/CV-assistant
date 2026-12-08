import type { StaticIntentData } from '../../src/resourceShapes.ts';

export const INTENTS = {
  WELCOME: 'welcome',
  TEST: 'test',
  A_RESTART: 'action.restart',
  Q_WHO_ARE_YOU: 'question.who-are-you',
  Q_WHO_IS_EDEN: 'question.who-is-eden',
  Q_SKILLS: 'question.skills',
  Q_DEGREE: 'question.degree',
  Q_PORTFOLIO: 'question.portfolio',
  Q_TIMELINE: 'question.timeline',
  Q_EXPERIENCES: 'question.experiences',
  Q_EXPERIENCE_FREELANCE: 'question.experience_freelance',
  Q_ACHIEVEMENTS: 'question.achievements',
  Q_PROJECTS: 'question.projects',
  Q_REWARDS: 'question.rewards',
  Q_PRIVACY_POLICY: 'question.privacy_policy',
  Q_TERM_OF_USE: 'question.term_of_use',
  Q_CONTACT_SIMPLE: 'question.contact_simple',
  Q_CHANGE_LANGUAGE: 'question.change_language',
  Q_SUMMARY: 'question.summary',
  Q_HOBBIES: 'question.hobbies',
  Q_QUALITIES_DEFECT: 'question.qualities_defect',
  Q_JOKE: 'question.joke',
  Q_LOOKS_LIKE: 'question.looks_like',
  Q_PAPER_CV: 'question.paper_cv',
  Q_LIVING_REGION: 'question.living_region',
  Q_PRICE: 'question.price',
  Q_WORKING_CONDITIONS: 'question.working_conditions',
  Q_AVAILABILITY: 'question.availability',
  Q_ALL_POSSIBILITIES: 'question.all_possibilities',
  Q_CAN_WORK_TECHNOLOGY: 'question.can_work_technology',
  Q_DID_WORK_TECHNOLOGY: 'question.did_work_technology',
  Q_SOCIAL_LINKS: 'question.social_links',
  Q_COMPANY_EXPERIENCE: 'question.company_experience',
  SMALLTALKS_PREFIX: 'smalltalk.',
} as const;

export const STATIC_INTENTS: StaticIntentData[] = [
  {
    triggers: {
      fullEqual: [
        'hello world',
        'foo',
        'bar',
        'baz',
        'foobar',
        'foobarbaz',
        'eo',
        'lol',
        'test',
        'test test',
        'aa',
        'qq',
        'azerty',
        'qwerty',
        'ping',
        'pong',
      ],
      regex: [
        /^hello[\s\W]?world[\W]?$/i,
        // to capture all letter sequences like abcd, bcde, azerty, qwerty
        /^(?:a(?=b)|b(?=c)|c(?=d)|d(?=e)|e(?=f)|f(?=g)|g(?=h)|h(?=i)|i(?=j)|j(?=k)|k(?=l)|l(?=m)|m(?=n)|n(?=o)|o(?=p)|p(?=q)|q(?=r)|r(?=s)|s(?=t)|t(?=u)|u(?=v)|v(?=w)|w(?=x)|x(?=y)|y(?=z)){2,}[a-z]$/i,
        /^(?:a(?=z)|z(?=e)|e(?=r)|r(?=t)|t(?=y)|y(?=u)|u(?=i)|i(?=o)|o(?=p)){3,}[azertyuiop]$/i,
        /^(?:q(?=w)|w(?=e)|e(?=r)|r(?=t)|t(?=y)|y(?=u)|u(?=i)|i(?=o)|o(?=p)){3,}[qwertyuiop]$/i,
      ],
    },
    displayName: INTENTS.TEST,
  },
  {
    triggers: {
      firstWord: ['man', 'ls'],
    },
    displayName: INTENTS.Q_ALL_POSSIBILITIES,
  },
];

export default INTENTS;
