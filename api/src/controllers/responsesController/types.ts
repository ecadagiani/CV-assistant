import type { ResponseBody } from '@cv-assistant/contract/payloads.ts';

import type { Message } from '../../models/message/index.ts';

/** A response as the chat builds it, before it is stored in its message and sent with a date and an id. */
export type ChatResponse = ResponseBody<Date | string>;

/** What the prepared answers read in the message that they answer. */
export type AnsweredMessage = Pick<Message, 'language' | 'parameters' | 'userMessage'>;
