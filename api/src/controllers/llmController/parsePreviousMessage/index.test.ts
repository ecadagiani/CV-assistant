import { describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.js';

import { fakeConversation, fakeMessage } from '../../../../test/helpers/chatFakes.ts';
import { TEST_SETTINGS } from '../../../../test/helpers/fakeSettings.ts';
import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../../constants.ts';
import { sliceAddEllipsis } from '../../../utils/string/index.ts';
import { parsePreviousMessagesForLLM } from './index.js';

function previous(text: string, responseId: string, responses: unknown[] = []) {
  return { responseId, responses, userMessage: { content: { text }, type: USER_MESSAGE_TYPE.DEFAULT } };
}

function textAnswer(content: unknown) {
  return { content, type: RESPONSE_TYPE.TEXT_RESPONSE };
}

interface Exchange {
  assistant: string;
  user: string;
}

async function parse(messages: null | unknown[], language = 'en'): Promise<Exchange[]> {
  const conversation = fakeConversation();
  conversation.findPreviousMessagesNotEmpty = vi.fn(() => Promise.resolve(messages));
  return (await parsePreviousMessagesForLLM(conversation, fakeMessage({ _id: 'current', language }))) as Exchange[];
}

/** Plain exchanges Q0/A0, Q1/A1... */
function filler(count: number) {
  return Array.from({ length: count }, (_, index) =>
    previous(`Q${String(index)}`, RESPONSE_ID.R_HOBBIES, [textAnswer(`A${String(index)}`)]),
  );
}

describe('parsePreviousMessagesForLLM', () => {
  it('returns an empty history for a new conversation', async () => {
    expect(await parse(null)).toStrictEqual([]);
    expect(await parse([])).toStrictEqual([]);
  });

  it('keeps the last LLM_PREVIOUS_MESSAGES_MAX exchanges, oldest first', async () => {
    const history = await parse(filler(7));

    expect(history.map((exchange) => exchange.user)).toStrictEqual(['Q2', 'Q3', 'Q4', 'Q5', 'Q6']);
  });

  it.each([
    [1, ['Q0']],
    [2, ['Q0', 'Q1']],
    [3, ['Q1', 'Q2']],
    [4, ['Q3']],
    [5, ['Q0', 'Q1', 'Q2', 'Q3', 'Q4']],
  ])('keeps, out of %i previous exchanges, %o', async (count, users) => {
    // Characterization of a bug: slice(length - LLM_PREVIOUS_MESSAGES_MAX) gets a negative start
    // under 5 exchanges, which counts from the end: with 3 or 4 previous exchanges, the LLM
    // receives only the last 2 or the last 1.
    const history = await parse(filler(count));

    expect(history.map((exchange) => exchange.user)).toStrictEqual(users);
  });

  it('picks the text of a bilingual answer in the language of the current message', async () => {
    const history = await parse(
      [previous('Hi', RESPONSE_ID.R_FIRST_WELCOME, [textAnswer({ en: 'Hello', fr: 'Bonjour' })])],
      'fr',
    );

    expect(history).toStrictEqual([{ assistant: 'Bonjour', user: 'Hi' }]);
  });

  it('joins several answers with a new line, and renders an event as a tag', async () => {
    const event = { content: { text: 'Event text', title: 'Acme' }, type: RESPONSE_TYPE.EVENT };
    const history = await parse([
      ...filler(4),
      previous('Acme?', 'R_COMPANY_EXPERIENCE-acme', [textAnswer('Here.'), event]),
    ]);

    expect(history[4]).toStrictEqual({ assistant: 'Here.\n<event(Acme)>Event text</event>', user: 'Acme?' });
  });

  it('summarizes the LLM_PREVIOUS_MESSAGES_SUMMARIZED oldest exchanges', async () => {
    const long = 'word '.repeat(200).trim(); // 999 characters
    const event = { content: { text: 'Event text', title: 'Acme' }, type: RESPONSE_TYPE.EVENT };
    const history = await parse([
      previous('Old', RESPONSE_ID.R_HOBBIES, [textAnswer(long), event]),
      ...filler(3),
      previous('Recent', RESPONSE_ID.R_HOBBIES, [textAnswer(long)]),
    ]);

    const summarizedLength = TEST_SETTINGS.LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH;
    expect(history[0]?.assistant).toBe(`${sliceAddEllipsis(long, summarizedLength)}\n<event(Acme)/>`);
    expect(history[1]?.assistant).toBe('A0'); // the second oldest is summarized too, but short
    expect(history[4]?.assistant).toBe(long); // under LLM_PREVIOUS_MESSAGE_MAX_LENGTH
  });

  it.each([
    [RESPONSE_TYPE.LLM_RESPONSE, RESPONSE_ID.R_LLM],
    [RESPONSE_TYPE.TEXT_WITH_IMAGE, RESPONSE_ID.R_WHO_IS_EDEN],
  ])('cuts the text of a %s answer, shorter when summarized', async (type, responseId) => {
    const long = 'word '.repeat(300).trim(); // 1499 characters
    const answer = { content: { text: long }, type };
    const history = await parse([
      previous('Old', responseId, [answer]),
      ...filler(3),
      previous('Recent', responseId, [answer]),
    ]);

    expect(history[0]?.assistant).toBe(
      sliceAddEllipsis(long, TEST_SETTINGS.LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH),
    );
    expect(history[4]?.assistant).toBe(sliceAddEllipsis(long, TEST_SETTINGS.LLM_PREVIOUS_MESSAGE_MAX_LENGTH));
  });

  it.each([
    [RESPONSE_ID.R_SKILLS, '<skills_tree/>'],
    [RESPONSE_ID.R_TIMELINE, '<timeline_all/>'],
    [RESPONSE_ID.R_EXPERIENCES, '<timeline_all/>'],
    [RESPONSE_ID.R_DEGREE, '<timeline_degree/>'],
    [RESPONSE_ID.R_PRIVACY_POLICY, '<privacy_policy/>'],
    [RESPONSE_ID.R_ACHIEVEMENTS, '<timeline_achievements/>'],
    [RESPONSE_ID.R_REWARDS, '<timeline_rewards/>'],
    [RESPONSE_ID.R_PORTFOLIO, '<timeline_portfolio/>'],
    [RESPONSE_ID.R_EXPERIENCE_FREELANCE, '<timeline_freelance/>'],
    [RESPONSE_ID.R_TERM_OF_USE, '<term_of_use/>'],
  ])('replaces the rich answer %s by the tag %s', async (responseId, tag) => {
    expect(
      await parse([previous('Show me', responseId, [{ content: {}, type: RESPONSE_TYPE.TIMELINE }])]),
    ).toStrictEqual([{ assistant: tag, user: 'Show me' }]);
  });

  it.each([
    [USER_MESSAGE_TYPE.INITIATE, {}, '--open_conversation--'],
    [USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL, {}, '--cancel_send_mail--'],
    [USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND, { body: 'Hello Robin' }, '--send_mail--\n<body>Hello Robin</body>'],
  ])('describes a %s message for the LLM', async (type, content, user) => {
    const message = {
      responseId: RESPONSE_ID.R_HOBBIES,
      responses: [textAnswer('Answer.')],
      userMessage: { content, type },
    };

    expect(await parse([message])).toStrictEqual([{ assistant: 'Answer.', user }]);
  });

  it('cuts a long contact body to USER_TEXT_MAX_LENGTH', async () => {
    const body = 'word '.repeat(100).trim();
    const message = {
      responseId: RESPONSE_ID.R_SEND_CONTACT_SIMPLE,
      responses: [textAnswer('Sent.')],
      userMessage: { content: { body }, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND },
    };

    expect((await parse([message]))[0]?.user).toBe(
      `--send_mail--\n<body>${sliceAddEllipsis(body, TEST_SETTINGS.USER_TEXT_MAX_LENGTH)}</body>`,
    );
  });

  it('leaves out the timeouts, the unknown message types and the unsupported response types', async () => {
    const history = await parse([
      previous('Slow', RESPONSE_ID.R_LLM_TIMEOUT, [textAnswer('Too slow.')]),
      previous('Picture?', RESPONSE_ID.R_LOOKS_LIKE, [{ content: {}, type: RESPONSE_TYPE.IMAGE }]),
      { responseId: RESPONSE_ID.R_HOBBIES, responses: [textAnswer('?')], userMessage: { content: {}, type: 'OTHER' } },
      previous('Kept', RESPONSE_ID.R_HOBBIES, [textAnswer('Yes.')]),
      previous('Also kept', RESPONSE_ID.R_HOBBIES, [textAnswer('Yes.')]), // 5 exchanges: see the slice bug above
    ]);

    expect(history.map((exchange) => exchange.user)).toStrictEqual(['Kept', 'Also kept']);
  });
});
