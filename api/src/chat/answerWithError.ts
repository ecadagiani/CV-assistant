import { serializeError } from 'serialize-error';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { PopulatedConversation } from '../models/conversation.ts';
import type { MessageDocument, StoredButton, StoredResponse } from '../models/message/index.ts';
import type { ChatSocket } from './types.ts';

import { formatErrorResponseToFront, getLanguageSource } from '../controllers/responsesController/sentResponses.ts';
import { logError } from '../utils/logger.ts';
import { addMessage } from './addMessage.ts';
import { logContextOf } from './logContext.ts';

type FailedAnswer = {
  conversation: PopulatedConversation;
  /** The message that was being answered, unless the failure came before it. */
  message?: MessageDocument | undefined;
  socket: ChatSocket;
};

type ErrorOptions = {
  /** The streamed response, still blank, that the error replaces. */
  completesResponseId?: string | undefined;
  /** What the visitor has already read of the answer: it stays above the error. The rest of the answer is dropped. */
  shownResponses?: StoredResponse[] | undefined;
};

/**
 * Tells the visitor that the answer failed, and stores the error in the conversation. It never throws: nothing would
 * catch it.
 */
export async function answerWithError(
  error: unknown,
  { conversation, message, socket }: FailedAnswer,
  { completesResponseId, shownResponses = [] }: ErrorOptions = {},
): Promise<void> {
  const logContext = logContextOf(conversation);
  logError(logContext, 'The answer failed', error, { messageId: message?._id });
  try {
    const answer = formatErrorResponseToFront({
      completesResponseId,
      // the conversation may have changed language since the message
      language: message?.language ?? conversation.language,
      languageSource: message && getLanguageSource(message, conversation),
    });
    socket.sendResponses(answer);

    // a failure before the message of the visitor was created gets a message of its own
    const failedMessage = message ?? addMessage(conversation, { repliedAt: new Date() });
    failedMessage.set({
      buttons: answer.buttons as StoredButton[],
      error: serializeError(error),
      input: undefined,
      responseId: RESPONSE_ID.R_ERROR,
      responses: [
        ...shownResponses,
        ...answer.responses.map((response) => ({
          content: 'content' in response ? response.content : undefined,
          type: response.type,
        })),
      ],
    });
    await failedMessage.save();
    // only when it has a new message: the visitor's next question may be saving it too, which Mongoose refuses
    if (!message) await conversation.save();
  } catch (failure) {
    logError(logContext, 'The error was not stored', failure);
  }
}
