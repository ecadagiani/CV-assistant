/** How a message becomes an answer: each step completes the message, then hands over to the next one. */
import type { ChatMiddleware } from './types.ts';

import { answerWithLlm } from './middlewares/answerWithLlm/index.ts';
import { changeLanguage } from './middlewares/changeLanguage.ts';
import { detectIntent } from './middlewares/detectIntent.ts';
import { sendContactMessage } from './middlewares/sendContactMessage.ts';
import { sendResponse } from './middlewares/sendResponse.ts';
import { sendWaitingMessage } from './middlewares/sendWaitingMessage.ts';
import { setButtons } from './middlewares/setButtons.ts';
import { setGreetingFlags } from './middlewares/setGreetingFlags.ts';
import { setInput } from './middlewares/setInput.ts';
import { setQuestionId } from './middlewares/setQuestionId.ts';
import { setResponseId } from './middlewares/setResponseId.ts';
import { setResponses } from './middlewares/setResponses.ts';

/** What happens to a message of the visitor. */
export const REPLY_CHAIN: readonly ChatMiddleware[] = [
  sendWaitingMessage, // asks for patience if the steps below take more than a few seconds
  detectIntent, // asks Dialogflow what the text means, and finds its language
  setQuestionId, // names the question, from the button clicked or from the intent
  changeLanguage, // follows the language that the visitor asks for, or writes in
  sendContactMessage, // emails the contact form
  setResponseId, // chooses the prepared answer
  setResponses, // builds it: texts, timeline, skills...
  answerWithLlm, // or, if none fits, streams one from the LLM: returns once it starts, the steps below run once it ends
  setInput, // shows the text field, or the contact form
  setButtons, // proposes what to ask next, except under a form
  sendResponse, // sends the complete answer, and stores it
];

/** What happens when a visitor opens the page. */
export const GREETING_CHAIN: readonly ChatMiddleware[] = [
  setGreetingFlags, // tells a first visit, a return after a long time, and a page opened again
  setQuestionId,
  setResponseId, // chooses the greeting, if any
  setResponses,
  setInput,
  setButtons,
  sendResponse,
];
