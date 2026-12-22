/** The layouts that the LLM displays under its text, over a real socket: the provider is scripted to call their tools. */
import _ from 'lodash';
import { describe, expect, it } from 'vitest';

import { INPUT_TYPE, RESPONSE_TYPE } from '../../src/constants.ts';
import { formatConversationToFront } from '../../src/controllers/formatController/index.ts';
import Conversation from '../../src/models/conversation/index.ts';
import Message from '../../src/models/message/index.ts';
import { askLlmTurns } from '../helpers/askLlm.ts';
import { connectVisitor, useChatServer } from '../helpers/chatClient.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { lastLlmRequest } from '../helpers/fakeChatProvider.ts';

useTestDatabase();
useChatServer();

const LOCALIZED_TEXT = { en: expect.any(String) as string, fr: expect.any(String) as string };

describe('layouts of an LLM answer', () => {
  it('streams the text, then sends the complete answer once, with its layout and its buttons', async () => {
    const visitor = await connectVisitor();
    const calls = [{ input: { events: ['globex_mission'] }, name: 'show_timeline' }];

    const { answer, events, saved } = await askLlmTurns(visitor, 'What does Robin do for Globex?', [
      { calls, texts: ['Here is ', 'the mission.'] },
    ]);

    expect(events.map(([name]) => name)).toStrictEqual([
      'send_responses',
      'send_stream',
      'send_stream',
      'send_responses',
    ]);
    const textId = `${String(saved._id)}_response0`;
    expect(events[0]?.[1]).toMatchObject({
      buttons: [],
      keepWaiting: true,
      responses: [{ content: { text: '' }, id: textId, noDelay: true, type: RESPONSE_TYPE.LLM_RESPONSE }],
    });
    // the client replaces the text without scrolling, because these are equal
    const [streamed] = (events[0]?.[1] as typeof answer).responses;
    expect(answer.responses[0]).toMatchObject(_.pick(streamed, ['date', 'type']));
    expect(answer.responses[0]?.noScroll).toBe(streamed?.noScroll);
    expect(events[2]?.[1]).toStrictEqual({ content: 'Here is the mission.', isDone: true, messageId: textId });
    expect(answer).toMatchObject({
      buttons: [{ text: LOCALIZED_TEXT }, { text: LOCALIZED_TEXT }, { text: LOCALIZED_TEXT }],
      completesResponseId: textId,
      input: { type: INPUT_TYPE.DEFAULT },
      responses: [
        { content: { text: 'Here is the mission.' }, id: textId, type: RESPONSE_TYPE.LLM_RESPONSE },
        {
          content: { events: [{ id: 'globex_mission', kind: 'work' }] },
          id: `${String(saved._id)}_response1`,
          noScroll: true,
          type: RESPONSE_TYPE.TIMELINE,
        },
      ],
    });
  });

  it('saves the whole answer, which the history gives back', async () => {
    const visitor = await connectVisitor();
    const calls = [{ input: { company: 'acme_robotics' }, name: 'show_company_experience' }];

    const { answer, saved } = await askLlmTurns(visitor, 'What did Robin do at Acme?', [{ calls, texts: ['This:'] }]);

    expect(saved.toObject()).toMatchObject({
      responses: [{ type: RESPONSE_TYPE.LLM_RESPONSE }, { type: RESPONSE_TYPE.EVENT }],
      tokens: { completion: 10 },
      toolCalls: calls,
    });
    const conversation = await Conversation.findByIdWithPopulate(visitor.conversationId);
    if (!conversation) throw new Error('The conversation is not saved');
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
    [{ categories: ['freelance'] }, 'show_timeline', '<timeline(freelance)/>'],
    // the database does not store an empty input
    [{}, 'show_timeline', '<timeline_all/>'],
    [{}, 'show_skills', '<skills_tree/>'],
  ])('gives the LLM, at the next question, the marker of the layout displayed with %j', async (input, name, marker) => {
    const visitor = await connectVisitor();
    await askLlmTurns(visitor, 'What did Robin do?', [{ calls: [{ input, name }], texts: ['This:'] }]);

    await askLlmTurns(visitor, 'Why?', [{ texts: ['By choice.'] }]);

    expect(lastLlmRequest().messages).toStrictEqual([
      { content: 'What did Robin do?', role: 'user' },
      { content: `This:\n${marker}`, role: 'assistant' },
      { content: 'Why?', role: 'user' },
    ]);
  });

  it('opens the contact form at the end, without buttons', async () => {
    const visitor = await connectVisitor();

    const { answer, events } = await askLlmTurns(visitor, 'May a visitor write to Robin?', [
      { calls: [{ input: {}, name: 'show_contact_form' }], texts: ['Yes, ', 'here.'] },
    ]);

    expect(events[0]?.[1]).not.toHaveProperty('input');
    expect(answer).toMatchObject({ buttons: [], input: { type: INPUT_TYPE.CONTACT_SIMPLE } });
    expect(answer.responses).toHaveLength(1);
  });

  it('displays a layout once, and at most two', async () => {
    const visitor = await connectVisitor();
    const show = (name: string) => ({ input: {}, name });

    const { answer, saved } = await askLlmTurns(visitor, 'Can Robin show everything at once?', [
      { calls: [show('show_skills'), show('show_skills'), show('show_timeline'), show('show_cv')], texts: ['All:'] },
    ]);

    expect(answer.responses.map(({ type }) => type)).toStrictEqual([
      RESPONSE_TYPE.LLM_RESPONSE,
      RESPONSE_TYPE.SKILLS,
      RESPONSE_TYPE.TIMELINE,
    ]);
    expect(saved.toolCalls.map(({ name }) => name)).toStrictEqual(['show_skills', 'show_timeline']);
  });

  it('replaces the empty text by the error alone when the LLM displays a layout and never writes', async () => {
    const visitor = await connectVisitor();

    const { answer, saved } = await askLlmTurns(visitor, 'Will Robin show it in silence?', [
      { calls: [{ input: {}, name: 'show_timeline' }] },
      {},
      {},
    ]);

    const error = { content: 'An error occurred.', type: RESPONSE_TYPE.TEXT_RESPONSE };
    expect(answer.responses).toHaveLength(1);
    expect(answer.responses).toMatchObject([{ ...error, id: `${String(saved._id)}_response0` }]);
    expect(saved.toolCalls.map(({ name }) => name)).toStrictEqual(['show_timeline']);
    expect(saved.toObject().responses).toHaveLength(1);
    expect(saved.toObject().responses).toMatchObject([error]);
  });

  it('displays nothing when the stream fails after the call', async () => {
    const visitor = await connectVisitor();
    const search = { input: { query: 'anything' }, name: 'search_knowledge' };

    // the search asks for a second request, which has no script: it fails
    const { answer, saved } = await askLlmTurns(visitor, 'Will this answer break?', [
      { calls: [{ input: {}, name: 'show_timeline' }, search], texts: ['Here ', 'it is.'] },
    ]);

    expect(answer.responses).toMatchObject([{ content: 'An error occurred.' }]);
    expect(saved.responses).toHaveLength(1);
    expect(await Message.countDocuments({ conversation: visitor.conversationId })).toBe(1);
  });
});
