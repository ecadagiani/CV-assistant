/** What the LLM shows under its text by calling its tools: a timeline, the skills, the contact form... */
import _ from 'lodash';
import { describe, expect, it } from 'vitest';

import { INPUT_TYPE, RESPONSE_TYPE } from '../../src/constants.ts';
import { formatConversationToFront } from '../../src/controllers/responsesController/sentResponses.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { ANY_ANSWER, lastLlmRequest, scriptBrokenLlm, scriptLlm } from './helpers/fakeChatProvider.ts';
import { ask, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

const LOCALIZED_TEXT = { en: expect.any(String) as string, fr: expect.any(String) as string };

describe('a layout of the LLM', () => {
  it('should come once the text is written, with the buttons', async () => {
    const visitor = await connectVisitor();
    const eventNames: string[] = [];
    visitor.socket.onAny((name: string) => eventNames.push(name));
    scriptLlm({
      calls: [{ input: { events: ['globex_mission'] }, name: 'show_timeline' }],
      texts: ['Here is ', 'the mission.'],
    });

    const { answer, saved, start, stream } = await ask(visitor, 'What does Robin do for Globex?');

    expect(eventNames).toStrictEqual(['send_responses', 'send_stream', 'send_stream', 'send_stream', 'send_responses']);
    const textId = `${String(saved._id)}_response0`;
    expect(start).toMatchObject({
      buttons: [],
      keepWaiting: true,
      responses: [{ content: { text: '' }, id: textId, noDelay: true, type: RESPONSE_TYPE.LLM_RESPONSE }],
    });
    expect(stream.at(-1)).toStrictEqual({ content: 'Here is the mission.', isDone: true, messageId: textId });
    expect(answer).toMatchObject({
      buttons: [{ text: LOCALIZED_TEXT }, { text: LOCALIZED_TEXT }, { text: LOCALIZED_TEXT }],
      completesResponseId: textId,
      input: { type: INPUT_TYPE.DEFAULT },
      responses: [
        { content: { text: 'Here is the mission.' }, id: textId, type: RESPONSE_TYPE.LLM_RESPONSE },
        {
          content: { events: [{ id: 'globex_mission', kind: 'work' }] },
          id: `${String(saved._id)}_response1`,
          type: RESPONSE_TYPE.TIMELINE,
        },
      ],
    });
    // the complete answer only changes the content of the streamed text
    expect(answer.responses[0]).toMatchObject(_.pick(start?.responses[0], ['date', 'type']));
  });

  it('should be shown again when the visitor comes back', async () => {
    const visitor = await connectVisitor();
    const calls = [{ input: { company: 'acme_robotics' }, name: 'show_company_experience' }];
    scriptLlm({ calls, texts: ['This:'], tokens: 10 });

    const { answer, saved } = await ask(visitor, 'What did Robin do at Acme?');

    expect(saved).toMatchObject({
      responses: [{ type: RESPONSE_TYPE.LLM_RESPONSE }, { type: RESPONSE_TYPE.EVENT }],
      tokens: { completion: 10 },
      toolCalls: calls,
    });
    const conversation = await ConversationModel.findByIdWithPopulate(visitor.conversationId);
    if (!conversation) throw new Error('The conversation is not stored');
    const history = JSON.parse(JSON.stringify(formatConversationToFront(conversation))) as typeof answer;
    expect(history.responses.slice(1).map(({ id, type }) => [id, type])).toStrictEqual(
      answer.responses.map(({ id, type }) => [id, type]),
    );
    expect(history.responses[2]).toMatchObject({ content: { id: 'acme_robotics_job', kind: 'work' } });
    expect(history.buttons?.map(({ payload, text }) => [payload, text])).toStrictEqual(
      answer.buttons?.map(({ payload, text }) => [payload, text]),
    );
  });

  it.each([
    ['a timeline of freelance work', { categories: ['freelance'] }, 'show_timeline', '<timeline(freelance)/>'],
    // the stored call has no input: Mongoose leaves out an empty object
    ['the whole timeline', {}, 'show_timeline', '<timeline_all/>'],
    ['the skills', {}, 'show_skills', '<skills_tree/>'],
  ])('should be a marker in the history of the next question: %s', async (_layout, input, name, marker) => {
    const visitor = await connectVisitor();
    scriptLlm({ calls: [{ input, name }], texts: ['This:'] }, ANY_ANSWER);
    await ask(visitor, 'What did Robin do?');

    await ask(visitor, 'Why?');

    expect(lastLlmRequest().messages).toStrictEqual([
      { content: 'What did Robin do?', role: 'user' },
      { content: `This:\n${marker}`, role: 'assistant' },
      { content: 'Why?', role: 'user' },
    ]);
  });

  it('should be the contact form, alone and without buttons, when the LLM opens it', async () => {
    const visitor = await connectVisitor();
    scriptLlm({ calls: [{ input: {}, name: 'show_contact_form' }], texts: ['Yes, ', 'here.'] });

    const { answer, start } = await ask(visitor, 'May a visitor write to Robin?');

    expect(start).not.toHaveProperty('input'); // the form comes with the end of the answer
    expect(answer).toMatchObject({ buttons: [], input: { type: INPUT_TYPE.CONTACT_SIMPLE } });
    expect(answer.responses).toHaveLength(1);
  });

  it('should be shown once, and with only one other', async () => {
    const visitor = await connectVisitor();
    const names = ['show_skills', 'show_skills', 'show_timeline', 'show_cv'];
    scriptLlm({ calls: names.map((name) => ({ input: {}, name })), texts: ['All:'] });

    const { answer, saved } = await ask(visitor, 'Can Robin show everything at once?');

    expect(answer.responses.map(({ type }) => type)).toStrictEqual([
      RESPONSE_TYPE.LLM_RESPONSE,
      RESPONSE_TYPE.SKILLS,
      RESPONSE_TYPE.TIMELINE,
    ]);
    expect(saved.toolCalls.map(({ name }) => name)).toStrictEqual(['show_skills', 'show_timeline']);
  });

  it('should give way to an error when the LLM never writes its text', async () => {
    const visitor = await connectVisitor();
    scriptLlm({ calls: [{ input: {}, name: 'show_timeline' }] }, {}, {});

    const { answer, saved } = await ask(visitor, 'Will Robin show it in silence?');

    const error = { content: 'An error occurred.', type: RESPONSE_TYPE.TEXT_RESPONSE };
    expect(answer.responses).toHaveLength(1);
    expect(answer.responses).toMatchObject([{ ...error, id: `${String(saved._id)}_response0` }]);
    expect(saved.toolCalls.map(({ name }) => name)).toStrictEqual(['show_timeline']);
    expect(saved.responses).toHaveLength(1);
    expect(saved.responses).toMatchObject([error]);
  });

  it('should give way to an error when the LLM breaks off after its text', async () => {
    const visitor = await connectVisitor();
    const search = { input: { query: 'anything' }, name: 'search_knowledge' };
    scriptLlm({ calls: [{ input: {}, name: 'show_timeline' }, search], texts: ['Here ', 'it is.'] });
    scriptBrokenLlm(); // the request that follows the search

    const { answer, saved } = await ask(visitor, 'Will this answer break?');

    expect(answer.responses).toMatchObject([{ content: 'An error occurred.' }]);
    expect(saved.responses).toMatchObject([{ content: { text: 'Here it is.' } }, { content: 'An error occurred.' }]);
    expect(await MessageModel.countDocuments({ conversation: visitor.conversationId })).toBe(1);
  });
});
