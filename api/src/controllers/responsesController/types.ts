import type { ResponseBody } from '@cv-assistant/contract/payloads.ts';

import type { Message } from '../../models/message/index.ts';

/** A response as the chat builds it, before it is stored in the message and sent with a date and an id. */
export type ChatResponse = {
  noDelay?: boolean | undefined;
  noScroll?: boolean | undefined;
} & ResponseBody<Date | string>;

/** What the handlers of a response read in the message being answered. */
export type AnsweredMessage = Pick<Message, 'intent' | 'language' | 'parameters' | 'userMessage'>;
