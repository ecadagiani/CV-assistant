/** The layouts that the LLM displays under its text, over a real socket: the provider is scripted to call their tools. */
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
    expect(events[2]?.[1]).toStrictEqual({ content: 'Here is the mission.', isDone: true, messageId: textId });
    expect(answer).toMatchObject({
      buttons: [{ text: LOCALIZED_TEXT }, { text: LOCALIZED_TEXT }, { text: LOCALIZED_TEXT }],
      input: { type: INPUT_TYPE.DEFAULT },
      responses: [
        { content: { text: 'Here is the mission.' }, id: textId, type: RESPONSE_TYPE.LLM_RESPONSE },
        {
          content: { events: [{ id: 'globex_mission' }] },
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
    expect(history.responses[2]).toMatchObject({ content: { id: 'acme_robotics_job' } });
    expect(history.buttons?.map(({ payload, text }) => [payload, text])).toStrictEqual(
      answer.buttons?.map(({ payload, text }) => [payload, text]),
    );
  });

  it('gives the LLM the marker of the layout in the history of the next question', async () => {
    const visitor = await connectVisitor();
    const calls = [{ input: { categories: ['freelance'] }, name: 'show_timeline' }];
    await askLlmTurns(visitor, 'Which freelance missions did Robin do?', [{ calls, texts: ['These:'] }]);

    await askLlmTurns(visitor, 'Why?', [{ texts: ['By choice.'] }]);

    expect(lastLlmRequest().messages).toStrictEqual([
      { content: 'Which freelance missions did Robin do?', role: 'user' },
      { content: 'These:\n<timeline(freelance)/>', role: 'assistant' },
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
