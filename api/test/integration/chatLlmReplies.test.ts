/** The replies that the LLM proposes under its answer, as buttons, with its tool `suggest_replies`. */
import { describe, expect, it } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { RESPONSE_TYPE } from '../../src/constants.ts';
import { TEXT_MISSING } from '../../src/controllers/llmController/tools/index.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { ANY_ANSWER, lastLlmRequest, scriptLlm, streamChat } from './helpers/fakeChatProvider.ts';
import { scriptIntent } from './helpers/fakeDialogflow.ts';
import { changeSetting } from './helpers/settings.ts';
import { ask, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

const STUDIES = 'What did Robin study?';

const suggest = (...replies: object[]) => ({ input: { replies }, name: 'suggest_replies' });
const search = (query: string) => ({ input: { query }, name: 'search_knowledge' });

describe('the replies of the LLM', () => {
  it('should be sent after the contact button, and stored', async () => {
    const visitor = await connectVisitor();
    scriptLlm({ ...ANY_ANSWER, calls: [suggest({ text: STUDIES }, { button: 'PDF_CV' })] });

    const { answer, saved } = await ask(visitor, 'Does Robin paint?');

    expect(answer.buttons).toMatchObject([
      { payload: PAYLOADS.CONTACT_SIMPLE },
      { text: { en: STUDIES, fr: STUDIES } },
      { payload: PAYLOADS.PDF_CV },
    ]);
    expect(answer.buttons?.[1]).not.toHaveProperty('payload');
    expect(saved.buttons.map(({ payload }) => payload)).toStrictEqual([
      PAYLOADS.CONTACT_SIMPLE,
      undefined,
      PAYLOADS.PDF_CV,
    ]);
  });

  it('should wait for its text when the LLM proposes them before it writes', async () => {
    const visitor = await connectVisitor();
    scriptLlm(
      { calls: [search('juggling')] },
      { calls: [suggest({ text: STUDIES }, { button: 'PDF_CV' })] },
      { texts: ['He ', 'does not.'] },
    );

    const { answer, saved } = await ask(visitor, 'Does Robin juggle?');

    expect(streamChat).toHaveBeenCalledTimes(3);
    expect(lastLlmRequest().rounds?.at(-1)?.results).toStrictEqual([
      { callId: 'call-0', text: `Done.\n${TEXT_MISSING}` },
    ]);
    const wholeAnswer = {
      buttons: [{ payload: PAYLOADS.CONTACT_SIMPLE }, { text: { en: STUDIES } }, { payload: PAYLOADS.PDF_CV }],
      responses: [{ content: { text: 'He does not.' } }],
    };
    expect(answer).toMatchObject(wholeAnswer);
    expect(saved).toMatchObject(wholeAnswer);
  });

  it('should give way to an error, which the next answer does not read, when the LLM never writes', async () => {
    const visitor = await connectVisitor();
    await changeSetting('LLM_TOOL_ROUNDS_MAX', 1); // then a last request, without any tool
    scriptLlm({ calls: [search('skating')] }, { calls: [suggest({ text: STUDIES })] }, {});

    const { answer, saved, start } = await ask(visitor, 'Does Robin skate?');

    expect(streamChat).toHaveBeenCalledTimes(3);
    const textId = `${String(saved._id)}_response0`;
    expect(start).toMatchObject({
      keepWaiting: true,
      responses: [{ content: { text: '' }, id: textId, type: RESPONSE_TYPE.LLM_RESPONSE }],
    });
    expect(answer).toMatchObject({
      buttons: [{ payload: PAYLOADS.SUMMARY }, { payload: PAYLOADS.EXPERIENCE }, { payload: PAYLOADS.SKILLS }],
      completesResponseId: textId,
      responses: [{ content: 'An error occurred.', id: textId, type: RESPONSE_TYPE.TEXT_RESPONSE }],
    });
    expect(answer).not.toHaveProperty('keepWaiting');
    expect(saved).toMatchObject({ responseId: RESPONSE_ID.R_ERROR, responses: [{ content: 'An error occurred.' }] });

    scriptLlm(ANY_ANSWER);
    await ask(visitor, 'And now?');
    expect(lastLlmRequest().messages.map(({ content }) => content)).toStrictEqual(['And now?']);
  });

  it('should be dropped, and replaced by the usual buttons, when the LLM invents their payload', async () => {
    const visitor = await connectVisitor();
    const invented = suggest({ button: 'free_money' }, { payload: 'free_money', text: 'Free money' });
    scriptLlm({ ...ANY_ANSWER, calls: [invented] });

    const { answer, saved } = await ask(visitor, 'Does Robin sing?');

    expect(answer.buttons).toHaveLength(3);
    expect(answer.buttons?.slice(0, 2)).toMatchObject([
      { payload: PAYLOADS.CONTACT_SIMPLE },
      { payload: PAYLOADS.ALL_POSSIBILITIES },
    ]);
    expect(Object.values(PAYLOADS)).toContain(answer.buttons?.[2]?.payload);
    expect(JSON.stringify(saved)).not.toMatch(/free.money/i);
  });

  it('should be answered like a typed question when the visitor clicks on one', async () => {
    const visitor = await connectVisitor();
    scriptLlm({ ...ANY_ANSWER, calls: [suggest({ text: STUDIES })] });
    await ask(visitor, 'Does Robin dance?');

    scriptIntent('question.hobbies');
    const { answer } = await ask(visitor, STUDIES); // the page sends the text of a button that has no payload

    expect(answer.responses).toMatchObject([{ content: 'Robin enjoys fictional hiking.' }]);
  });
});
