import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import { INPUT_TYPE } from '@cv-assistant/contract/constants.ts';

export { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '@cv-assistant/contract/constants.ts';

/** The type of a message that the client cannot read. */
export const UNREADABLE = 'UNREADABLE';

/** The question field, in place of the contact form. */
export const DEFAULT_INPUT: ChatInput = { data: {}, type: INPUT_TYPE.DEFAULT };

/** The name on the page: a proper noun, the same in every language. */
export const OWNER_NAME = 'Eden Cadagiani';

/**
 * The longest texts of the fields, in characters: the defaults of the API settings USER_TEXT_INTENT_MAX_LENGTH,
 * USER_TEXT_MAX_LENGTH and USER_CONTACT_BODY_MAX_LENGTH. The API cuts a longer text, without an error (`textUpTo` in
 * api/src/chat/userMessage.ts).
 */
export const DEFAULT_INPUT_MAX_LENGTH = 256;
export const CONTACT_INPUT_MAX_LENGTH = 256;
export const CONTACT_BODY_MAX_LENGTH = 8192;

/** Says where the visitor comes from: `?o=linkedin`. */
export const ORIGIN_QUERY_PARAM = 'o';

/** How long the page waits for a silent server, in ms. */
export const SERVER_SILENCE_DELAY = 8000;

/** How long the visitor can undo a restart, in ms. */
export const UNDO_DURATION = 5000;
