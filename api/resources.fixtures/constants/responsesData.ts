import type { ResponseDefinition, ResponseTemplate } from '../../src/resourceShapes.ts';

import { RESPONSE_TYPE } from '../../src/constants.ts';
import { RESPONSE_ID } from './responseId.ts';
import { EVENT_CATEGORY } from './responseTimelineData.ts';

// Response data shape: see the RESPONSE_DATA documentation in the private submodule
// and src/controllers/responsesController/responses/index.ts.
// Every RESPONSE_ID of the real submodule has an entry here, with the same response types.

const text = (translations: string | string[], extra: { noScroll?: boolean } = {}): ResponseTemplate => ({
  type: RESPONSE_TYPE.TEXT_RESPONSE,
  content: { translations: Array.isArray(translations) ? translations : [translations] },
  ...extra,
});

const multiLingualText = (translation: string): ResponseTemplate => ({
  type: RESPONSE_TYPE.TEXT_RESPONSE,
  content: { translations: [translation], multiLingual: true },
});

const timeline = (categories?: string[]): ResponseTemplate => ({
  type: RESPONSE_TYPE.TIMELINE,
  noScroll: true,
  ...(categories && { categories }),
});

export const RESPONSE_DATA: Record<string, ResponseDefinition> = {
  [RESPONSE_ID.R_FIRST_WELCOME]: {
    responses: [multiLingualText('hello_first_message'), multiLingualText('cookie_consent')],
  },
  [RESPONSE_ID.R_CHANGE_LANGUAGE]: { responses: [text('change_language')] },
  [RESPONSE_ID.R_NOT_SUPPORTED_LANGUAGE]: { responses: [text('not_supported_language')] },
  [RESPONSE_ID.R_LONG_TIME_WELCOME]: { responses: [text('long_time_no_see')] },
  [RESPONSE_ID.R_HELLO]: { responses: [text('hello')] },
  [RESPONSE_ID.R_PRIVACY_POLICY]: { responses: [text('privacy_policy', { noScroll: true })] },
  [RESPONSE_ID.R_TERM_OF_USE]: { responses: [text('term_of_use', { noScroll: true })] },
  [RESPONSE_ID.R_WHO_ARE_YOU]: { responses: [text('who_are_you')] },
  [RESPONSE_ID.R_WHO_IS_EDEN]: {
    responses: [
      {
        type: RESPONSE_TYPE.TEXT_WITH_IMAGE,
        content: {
          translations: ['who_is_eden'],
          picture: 'placeholder.png',
          pictureAlt: 'alt_picture_eden',
        },
      },
      text(['reengagement', 'reengagement2']),
    ],
  },
  [RESPONSE_ID.R_SKILLS]: {
    responses: [text('present_skills'), { type: RESPONSE_TYPE.SKILLS }, text('other_skills')],
  },
  [RESPONSE_ID.R_CONTACT_SIMPLE]: { responses: [text('contact_simple')] },
  [RESPONSE_ID.R_ERROR]: { responses: [text('error')] },
  [RESPONSE_ID.R_FALLBACK]: { responses: [text('fallback')] },
  [RESPONSE_ID.R_RESTART]: {
    responses: [text('restart'), { type: RESPONSE_TYPE.RESTART }],
  },
  [RESPONSE_ID.R_CANCEL_CONTACT_SIMPLE]: { responses: [text('cancel_contact_simple')] },
  [RESPONSE_ID.R_SEND_CONTACT_SIMPLE]: { responses: [text('send_contact_simple')] },
  [RESPONSE_ID.R_CONTACT_SIMPLE_EMAIL_FORMAT_INVALID]: { responses: [text('contact_simple_email_format_invalid')] },
  [RESPONSE_ID.R_CONTACT_SIMPLE_EMAIL_ADDRESS_INVALID]: { responses: [text('contact_simple_email_address_invalid')] },
  [RESPONSE_ID.R_TOO_MANY_CONTACT_SIMPLE_BY_USER]: { responses: [text('too_many_contact_simple_by_user')] },
  [RESPONSE_ID.R_TOO_MANY_EMAIL_SENDED_AT_TIME]: { responses: [text('too_many_email_sended_at_time')] },
  [RESPONSE_ID.R_SUMMARY]: { responses: [text('summary')] },
  [RESPONSE_ID.R_HOBBIES]: { responses: [text('hobbies')] },
  [RESPONSE_ID.R_QUALITIES_DEFECT]: { responses: [text('qualities_defect')] },
  [RESPONSE_ID.R_JOKE]: {
    responses: [text('present_meme'), { handler: 'JOKE_IMAGE' }],
  },
  [RESPONSE_ID.R_LOOKS_LIKE]: {
    responses: [
      text('present_eden_photo'),
      {
        type: RESPONSE_TYPE.IMAGE,
        content: {
          id: 'profile_picture',
          src: 'placeholder.png',
          alt: 'alt_picture_eden',
          height: 1,
          width: 1,
        },
      },
      text('reengagement'),
    ],
  },
  [RESPONSE_ID.R_PDF_VERSION]: {
    responses: [
      text('there_is_pdf_version'),
      {
        type: RESPONSE_TYPE.FILE,
        content: {
          fileType: 'pdf',
          urlByLanguage: { en: 'resume.pdf', fr: 'resume.pdf' },
          name: 'resume.pdf',
        },
      },
    ],
  },
  [RESPONSE_ID.R_LIVING_REGION]: { responses: [text('living_region'), text('reengagement')] },
  [RESPONSE_ID.R_PRICE]: { responses: [text('pricing')] },
  [RESPONSE_ID.R_WORKING_CONDITIONS]: {
    responses: [text('working_conditions'), text('working_conditions_reengagement')],
  },
  [RESPONSE_ID.R_AVAILABILITY]: { responses: [text('availability')] },
  [RESPONSE_ID.R_ALL_POSSIBILITIES]: { responses: [text('all_possibilities')] },
  [RESPONSE_ID.R_TEST]: { responses: [text('test')] },
  [RESPONSE_ID.R_SOCIAL_LINKS]: { responses: [text('social_links')] },
  [RESPONSE_ID.R_WAITING]: { responses: [text('wait_thinking')] },
  [RESPONSE_ID.R_LLM_QUOTA]: { responses: [text('llm_quota')] },
  [RESPONSE_ID.R_LLM_TIMEOUT]: { responses: [text('llm_timeout')] },
  [RESPONSE_ID.R_TIMELINE]: {
    responses: [text('present_timeline'), timeline()],
  },
  [RESPONSE_ID.R_EXPERIENCES]: {
    responses: [
      text('present_experiences'),
      timeline([EVENT_CATEGORY.COMPANY]),
      text('further_timeline', { noScroll: true }),
    ],
  },
  [RESPONSE_ID.R_REWARDS]: {
    responses: [
      text('present_rewards'),
      timeline([EVENT_CATEGORY.REWARD]),
      text('further_timeline', { noScroll: true }),
    ],
  },
  [RESPONSE_ID.R_DEGREE]: {
    responses: [
      text('present_degrees'),
      timeline([EVENT_CATEGORY.SCHOOL]),
      text('further_timeline', { noScroll: true }),
    ],
  },
  [RESPONSE_ID.R_EXPERIENCE_FREELANCE]: {
    responses: [
      text('present_experience_freelance'),
      timeline([EVENT_CATEGORY.FREELANCE]),
      text('further_timeline', { noScroll: true }),
    ],
  },
  [RESPONSE_ID.R_ACHIEVEMENTS]: {
    responses: [
      text('present_achievements'),
      timeline([EVENT_CATEGORY.COMPANY, EVENT_CATEGORY.PROJECT]),
      text('further_github', { noScroll: true }),
    ],
  },
  [RESPONSE_ID.R_PORTFOLIO]: {
    responses: [
      text('present_portfolio'),
      timeline([EVENT_CATEGORY.PROJECT, EVENT_CATEGORY.COMPANY, EVENT_CATEGORY.REWARD]),
      text('further_timeline_github', { noScroll: true }),
    ],
  },
  [RESPONSE_ID.R_CAN_WORK_TECHNOLOGY]: { handler: 'CAN_WORK_TECHNOLOGY' },
  [RESPONSE_ID.R_DID_WORK_TECHNOLOGY]: { handler: 'DID_WORK_TECHNOLOGY' },
  [RESPONSE_ID.R_COMPANY_EXPERIENCE]: { handler: 'COMPANY_EXPERIENCE' },
};

export default RESPONSE_DATA;
