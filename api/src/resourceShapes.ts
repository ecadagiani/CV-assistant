import type { RESPONSE_TYPE } from '@cv-assistant/contract/constants.ts';
import type {
  EventSkill,
  ImageContent,
  SkillItem,
  TimelineContent,
  TimelineEvent,
} from '@cv-assistant/contract/payloads.ts';

/**
 * The shapes of the data in the resources folder (`#resources/constants`), which holds the content of the CV.
 * The texts there are translation keys of the locales, and the images are paths under its images folder.
 */
import type { TECH_PROFICIENCY } from './constants.ts';

/** One image of a joke, by its id. */
export type JokeData = {
  alt: string;
  height: number;
  /** A text sent before the image. */
  messageBefore?: string | undefined;
  src: string;
  width: number;
};

/** The photo of the owner: `alt` is a translation key of the message locale. */
export type PhotoData = ImageContent;

/** The CV as a file, one per language. */
export type CvData = { fileType: string; name: string; urlByLanguage: Record<string, string> };

/** One category of the skills grid, before its names are translated and its images resolved. */
export type SkillCategoryData = {
  key: string;
  links: { from: string; to: string }[];
  skills: Record<string, { item: SkillItem; variant?: SkillItem | undefined }>;
};

/** One event of the career timeline, with what the chat uses to find it. */
export type TimelineEventData = {
  /** The categories a timeline response filters on. */
  categories: string[];
  /** The company the event belongs to: a value of the company entity. */
  entityCompany?: string | undefined;
  /** The technologies used during the event: values of the technology entity. */
  entityTechnologies?: string[] | undefined;
  skills?: EventSkill[] | undefined;
} & TimelineEvent<Date>;

export type TimelineData = {
  events: TimelineEventData[];
  params: TimelineContent['params'];
};

type ResponseTemplateBase = {
  /** The chat does not scroll to this response. */
  noScroll?: boolean | undefined;
};

/** The translation keys of a text: one is picked at random. */
type Translations = string[];

/**
 * One response of a response id, before it is translated for a visitor. Those with a layout name it by its type: the
 * layout holds its content (src/controllers/responsesController/layouts).
 */
export type ResponseTemplate =
  | {
      /** Only the events of these categories; every event without it. */
      categories?: string[] | undefined;
      type: typeof RESPONSE_TYPE.TIMELINE;
    }
  | ({
      content: {
        /** Sent in French and in English at once, for the messages shown before the language is known. */
        multiLingual?: boolean | undefined;
        picture: string;
        pictureAlt: string;
        translations: Translations;
      };
      type: typeof RESPONSE_TYPE.TEXT_WITH_IMAGE;
    } & ResponseTemplateBase)
  | ({
      content: { multiLingual?: boolean | undefined; translations: Translations };
      type: typeof RESPONSE_TYPE.TEXT_RESPONSE;
    } & ResponseTemplateBase)
  | { handler: 'JOKE_IMAGE' }
  | { type: typeof RESPONSE_TYPE.FILE }
  | { type: typeof RESPONSE_TYPE.IMAGE }
  | { type: typeof RESPONSE_TYPE.RESTART }
  | { type: typeof RESPONSE_TYPE.SKILLS };

/** What a response id answers: fixed responses, or a handler that builds them from the message. */
export type ResponseDefinition =
  { handler: 'CAN_WORK_TECHNOLOGY' | 'COMPANY_EXPERIENCE' | 'DID_WORK_TECHNOLOGY' } | { responses: ResponseTemplate[] };

/** A Dialogflow entity: the names of its parameters in the intents, and its values. */
type EntityData<Value> = {
  name: string[];
  values: Record<string, { value: string } & Value>;
};

export type CompanyEntityData = EntityData<{ title: string }>;

export type TechnologyEntityData = EntityData<{ level: (typeof TECH_PROFICIENCY)[keyof typeof TECH_PROFICIENCY] }>;

/**
 * A button offered under a response: `text` is a translation key of the button locale. The LLM chooses a button by its
 * key in BUTTONS and never sees its text: name the key after what the button answers.
 */
export type ButtonData = {
  payload: string;
  text: string;
};

/** An intent found without Dialogflow, when the text of the visitor matches one of its triggers. */
export type StaticIntentData = {
  displayName: string;
  triggers: {
    /** The first word of the text, in lower case. */
    firstWord?: string[] | undefined;
    /** The whole text, trimmed and in lower case. */
    fullEqual?: string[] | undefined;
    regex?: RegExp[] | undefined;
  };
};

/** The intents and the payloads that lead to a question id. */
export type QuestionTriggers = {
  intents: string[];
  payloads: string[];
};

/** The intents and the payloads that lead to a response id. */
export type ResponseTriggers = Partial<QuestionTriggers>;

/** A Dialogflow entity, as scripts/syncEntity sends it. */
export type DialogflowEntityData = {
  entries: { synonyms: { en: string[]; fr: string[] }; value: string }[];
  name: string;
};
