export { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '@cv-assistant/contract/constants.ts';

/** The type that a message of the server takes when the client cannot read it. */
export const UNREADABLE = 'UNREADABLE';

/** The name on the page: a proper noun, the same in each language. */
export const RESUME_NAME = 'Eden Cadagiani';

export const DEFAULT_INPUT_MAX_LENGTH = 256;
export const CONTACT_INPUT_MAX_LENGTH = 256;
export const CONTACT_BODY_MAX_LENGTH = 8192;
export const ORIGIN_QUERY_PARAM = 'o';
export const ORIGIN_QUERY_MAX_LENGTH = 256;

export const DISABLED_INPUT_TIMEOUT = 8000;

/** How long the visitor can undo a restart, in ms. */
export const UNDO_DURATION = 5000;
