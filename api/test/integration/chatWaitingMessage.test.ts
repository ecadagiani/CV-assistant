/** The text that asks for patience, before an answer that takes time. */
import { setTimeout } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';

import { contentOf } from './helpers/chatEvents.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { detectDialogflowIntent } from './helpers/fakeDialogflow.ts';
import { changeSetting } from './helpers/settings.ts';
import { ask, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

describe('an answer that takes time', () => {
  it('should come after a text that asks for patience when Dialogflow is slow', async () => {
    const visitor = await connectVisitor();
    await changeSetting('WAITING_MESSAGE_TIMEOUT', 10);
    const hobbies = { intent: { displayName: 'question.hobbies' }, parameters: null };
    detectDialogflowIntent.mockImplementationOnce(() => setTimeout(100, hobbies));

    const { answer, start } = await ask(visitor, 'What are your hobbies?');

    expect(start?.responses.map(contentOf)).toStrictEqual(['Let me think...']);
    expect(answer.responses.map(contentOf)).toStrictEqual(['Robin enjoys fictional hiking.']);
  });
});
