import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { MessageDocument } from '../../../models/message/index.ts';

import { TEST_SETTINGS } from '../../../../test/helpers/fakeSettings.ts';
import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../../constants.ts';
import { sliceAddEllipsis } from '../../../utils/string/index.ts';
import { parsePreviousMessagesForLLM } from './index.ts';

function previous(text: string, responseId: string, responses: unknown[] = [], toolCalls: unknown[] = []) {
  return { responseId, responses, toolCalls, userMessage: { content: { text }, type: USER_MESSAGE_TYPE.DEFAULT } };
}

function textAnswer(content: unknown) {
  return { content, type: RESPONSE_TYPE.TEXT_RESPONSE };
}

function contactMessage(body: string, responseId: string, answer: string) {
  const userMessage = { content: { body }, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND };
  return { responseId, responses: [textAnswer(answer)], userMessage };
}

function parse(messages: null | object[], language = 'en') {
  // Only the fields the parser reads, not whole documents
  const conversation = { findPreviousMessagesNotEmpty: () => Promise.resolve(messages as MessageDocument[] | null) };
  return parsePreviousMessagesForLLM(conversation, { _id: new Types.ObjectId(), language });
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
    [3, ['Q0', 'Q1', 'Q2']],
    [4, ['Q0', 'Q1', 'Q2', 'Q3']],
    [5, ['Q0', 'Q1', 'Q2', 'Q3', 'Q4']],
    [6, ['Q1', 'Q2', 'Q3', 'Q4', 'Q5']],
  ])('keeps, out of %i previous exchanges, %o', async (count, users) => {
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

  it('gives the text of an LLM answer, then a marker for each layout, without its replies', async () => {
    const responses = [
      { content: { text: 'Two awards.' }, type: RESPONSE_TYPE.LLM_RESPONSE },
      { content: { events: [], params: {} }, type: RESPONSE_TYPE.TIMELINE },
      { content: [], type: RESPONSE_TYPE.SKILLS },
    ];
    const toolCalls = [
      { input: { categories: ['reward'] }, name: 'show_timeline' },
      { input: { replies: [{ button: 'PDF_CV' }] }, name: 'suggest_replies' },
      { input: {}, name: 'show_skills' },
    ];

    expect(await parse([previous('Awards?', RESPONSE_ID.R_LLM, responses, toolCalls)])).toStrictEqual([
      { assistant: 'Two awards.\n<timeline(reward)/>\n<skills_tree/>', user: 'Awards?' },
    ]);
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
    [5, 1, []],
    [5, 3, []],
    [5, 4, [0]],
    [5, 6, [0, 1]],
    [1, 1, [0]], // fewer than LLM_PREVIOUS_MESSAGES_SUMMARIZED, 2
  ])('with a window of %i, shortens out of %i previous exchanges the kept ones %j', async (max, count, shortened) => {
    const long = 'word '.repeat(200).trim(); // 999 characters
    const { LLM_PREVIOUS_MESSAGES_MAX } = TEST_SETTINGS;
    TEST_SETTINGS.LLM_PREVIOUS_MESSAGES_MAX = max;
    try {
      const messages = Array.from({ length: count }, () => previous('Q', RESPONSE_ID.R_HOBBIES, [textAnswer(long)]));
      const history = await parse(messages);

      expect(history.flatMap(({ assistant }, index) => (assistant === long ? [] : [index]))).toStrictEqual(shortened);
    } finally {
      TEST_SETTINGS.LLM_PREVIOUS_MESSAGES_MAX = LLM_PREVIOUS_MESSAGES_MAX;
    }
  });

  it.each([
    [RESPONSE_TYPE.LLM_RESPONSE, RESPONSE_ID.R_LLM],
    [RESPONSE_TYPE.TEXT_WITH_IMAGE, 'R_WHO_IS_EDEN'], // a removed answer: only stored conversations hold one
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
    [RESPONSE_ID.R_EXPERIENCES, '<timeline(company)/>'],
    [RESPONSE_ID.R_DEGREE, '<timeline(school)/>'],
    [RESPONSE_ID.R_PRIVACY_POLICY, '<privacy_policy/>'],
    [RESPONSE_ID.R_ACHIEVEMENTS, '<timeline(company, project)/>'],
    [RESPONSE_ID.R_REWARDS, '<timeline(reward)/>'],
    [RESPONSE_ID.R_PORTFOLIO, '<timeline(project, company, reward)/>'],
    [RESPONSE_ID.R_EXPERIENCE_FREELANCE, '<timeline(freelance)/>'],
    [RESPONSE_ID.R_PDF_VERSION, '<cv_pdf/>'],
    [RESPONSE_ID.R_TERM_OF_USE, '<term_of_use/>'],
    ['R_LOOKS_LIKE', '<photo/>'], // a removed answer: only stored conversations hold one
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
    const history = await parse([contactMessage(body, RESPONSE_ID.R_SEND_CONTACT_SIMPLE, 'Sent.')]);

    const cutBody = sliceAddEllipsis(body, TEST_SETTINGS.USER_TEXT_MAX_LENGTH);
    expect(history[0]?.user).toBe(`--send_mail--\n<body>${cutBody}</body>`);
  });

  it.each([
    [RESPONSE_ID.R_ERROR, 0],
    [RESPONSE_ID.R_FALLBACK, 0],
    [RESPONSE_ID.R_LLM_QUOTA, 0],
    [RESPONSE_ID.R_LLM_TIMEOUT, 0],
    // these say what became of the message
    [RESPONSE_ID.R_NOT_SUPPORTED_LANGUAGE, 1],
    [RESPONSE_ID.R_CONTACT_SIMPLE_EMAIL_FORMAT_INVALID, 1],
  ])('of an exchange answered by %s, keeps %i', async (responseId, kept) => {
    expect(await parse([previous('Why?', responseId, [textAnswer('Sorry.')])])).toHaveLength(kept);
  });

  it('keeps a contact message that could not be sent, with the error', async () => {
    const [exchange] = await parse([contactMessage('Hello Robin', RESPONSE_ID.R_ERROR, 'An error occurred.')]);

    expect(exchange?.assistant).toBe('An error occurred.');
  });

  it('fills the window with older exchanges in place of those left out', async () => {
    const history = await parse([
      ...filler(6),
      previous('Slow', RESPONSE_ID.R_LLM_TIMEOUT, [textAnswer('Too slow.')]),
      previous('A joke?', 'R_JOKE', [{ content: {}, type: RESPONSE_TYPE.IMAGE }]),
      { responseId: RESPONSE_ID.R_HOBBIES, responses: [textAnswer('?')], userMessage: { content: {}, type: 'OTHER' } },
      previous('Last', RESPONSE_ID.R_HOBBIES, [textAnswer('Yes.')]),
    ]);

    expect(history.map((exchange) => exchange.user)).toStrictEqual(['Q2', 'Q3', 'Q4', 'Q5', 'Last']);
  });

  it('leaves out a message stored without user message', async () => {
    expect(await parse([{ responseId: RESPONSE_ID.R_HOBBIES, responses: [textAnswer('Answer.')] }])).toStrictEqual([]);
  });

  it('gives an empty text for a user message stored without content', async () => {
    const message = {
      responseId: RESPONSE_ID.R_HOBBIES,
      responses: [textAnswer('Answer.')],
      userMessage: { type: USER_MESSAGE_TYPE.DEFAULT },
    };

    expect(await parse([message])).toStrictEqual([{ assistant: 'Answer.', user: '' }]);
  });

  it('gives an empty text for a bilingual answer without the language of the current message', async () => {
    const history = await parse([previous('Hi', RESPONSE_ID.R_FIRST_WELCOME, [textAnswer({ en: 'Hello' })])], 'fr');

    expect(history).toStrictEqual([{ assistant: '', user: 'Hi' }]);
  });
});
