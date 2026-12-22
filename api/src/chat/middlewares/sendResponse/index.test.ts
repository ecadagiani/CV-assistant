/** sendResponse sends the responses, buttons and input of the message to the client. */
import { describe, expect, it } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { fakeMessage, fakeSocket, runMiddleware } from '../../../../test/helpers/chatFakes.ts';
import { RESPONSE_TYPE } from '../../../constants.ts';
import sendResponseMiddleware from './index.ts';

describe('sendResponse middleware', () => {
  it('sends the responses, buttons and input to the client, then saves the reply time', async () => {
    const socket = fakeSocket();
    const message = fakeMessage({
      buttons: [{ payload: 'summary', text: { en: 'Summary', fr: 'Résumé' } }],
      input: { data: {}, type: 'DEFAULT' },
      language: 'fr',
      responseId: RESPONSE_ID.R_SUMMARY,
      responses: [{ content: 'Text', noDelay: true, type: RESPONSE_TYPE.TEXT_RESPONSE }],
    });

    await runMiddleware(sendResponseMiddleware, message, { socket });

    expect(socket.sendResponses).toHaveBeenCalledWith({
      buttons: message.buttons,
      input: message.input,
      language: 'fr',
      responses: [
        {
          content: 'Text',
          date: message.createdAt,
          id: 'message-id_response0',
          isUser: false,
          noDelay: true,
          noScroll: undefined,
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
      ],
    });
    expect(message.repliedAt).toBeInstanceOf(Date);
    expect(message.save).toHaveBeenCalled();
  });

  it('keeps the reply time of an answer whose text was streamed before', async () => {
    const repliedAt = new Date(2026, 0, 1);
    const message = fakeMessage({ repliedAt, responses: [] });

    await runMiddleware(sendResponseMiddleware, message);

    expect(message.repliedAt).toBe(repliedAt);
  });
});
