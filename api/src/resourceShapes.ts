/**
 * The shapes of the data in the resources folder (`#resources/constants`), which holds the content of the CV.
 * The texts there are translation keys of the locales, and the images are paths under its images folder.
 */
import type { TECH_PROFICIENCY } from './constants.ts';
import type { RESPONSE_TYPE } from './contract/constants.ts';
import type { EventSkill, SkillItem, TimelineContent, TimelineEvent } from './contract/payloads.ts';

/** One image of a joke, by its id. */
export interface JokeData {
  alt: string;
  height: number;
  /** A text sent before the image. */
  messageBefore?: string | undefined;
  src: string;
  width: number;
}

/** One category of the skills grid, before its names are translated and its images resolved. */
export interface SkillCategoryData {
  key: string;
  links: { from: string; to: string }[];
  skills: Record<string, { item: SkillItem; variant?: SkillItem | undefined }>;
}

/** One event of the career timeline, with what the chat uses to find it. */
export interface TimelineEventData extends TimelineEvent<Date> {
  /** The categories a timeline response filters on. */
  categories: string[];
  /** The company the event belongs to: a value of the company entity. */
  entityCompany?: string | undefined;
  /** The technologies used during the event: values of the technology entity. */
  entityTechnologies?: string[] | undefined;
  skills?: EventSkill[] | undefined;
}

export interface TimelineData {
  events: TimelineEventData[];
  params: TimelineContent['params'];
}

interface ResponseTemplateBase {
  /** The chat does not scroll to this response. */
  noScroll?: boolean | undefined;
}

/** The translation keys of a text: one is picked at random. */
type Translations = string[];

/** One response of a response id, before it is translated for a visitor. */
export type ResponseTemplate =
  | ({
      /** Only the events of these categories; every event without it. */
      categories?: string[] | undefined;
      type: typeof RESPONSE_TYPE.TIMELINE;
    } & ResponseTemplateBase)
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
      content: {
        alt: string;
        height?: number | undefined;
        id?: string | undefined;
        src: string;
        width?: number | undefined;
      };
      type: typeof RESPONSE_TYPE.IMAGE;
    } & ResponseTemplateBase)
  | ({
      content: { fileType: string; name: string; urlByLanguage: Record<string, string> };
      type: typeof RESPONSE_TYPE.FILE;
    } & ResponseTemplateBase)
  | ({
      content: { multiLingual?: boolean | undefined; translations: Translations };
      type: typeof RESPONSE_TYPE.TEXT_RESPONSE;
    } & ResponseTemplateBase)
  | { handler: 'JOKE_IMAGE' }
  | { type: typeof RESPONSE_TYPE.RESTART }
  | ({ type: typeof RESPONSE_TYPE.SKILLS } & ResponseTemplateBase);

/** What a response id answers: fixed responses, or a handler that builds them from the message. */
export type ResponseDefinition =
  | { handler: 'CAN_WORK_TECHNOLOGY' | 'COMPANY_EXPERIENCE' | 'DID_WORK_TECHNOLOGY' | 'SMALLTALK' }
  | { responses: ResponseTemplate[] };

/** A Dialogflow entity: the names of its parameters in the intents, and its values. */
interface EntityData<Value> {
  name: string[];
  values: Record<string, { value: string } & Value>;
}

export type CompanyEntityData = EntityData<{ title: string }>;

export type TechnologyEntityData = EntityData<{ level: (typeof TECH_PROFICIENCY)[keyof typeof TECH_PROFICIENCY] }>;

/** A button offered under a response: `text` is a translation key of the button locale. */
export interface ButtonData {
  payload: string;
  text: string;
}

/** An intent found without Dialogflow, when the text of the visitor matches one of its triggers. */
export interface StaticIntentData {
  displayName: string;
  triggers: {
    /** The first word of the text, in lower case. */
    firstWord?: string[] | undefined;
    /** The whole text, trimmed and in lower case. */
    fullEqual?: string[] | undefined;
    regex?: RegExp[] | undefined;
  };
}

/** The intents and the payloads that lead to a question id. */
export interface QuestionTriggers {
  intents: string[];
  payloads: string[];
}

/** The intents and the payloads that lead to a response id. */
export type ResponseTriggers = Partial<QuestionTriggers>;

/** A Dialogflow entity, as scripts/createEntity sends it. */
export interface DialogflowEntityData {
  entries: { synonyms: { en: string[]; fr: string[] }; value: string }[];
  name: string;
}
