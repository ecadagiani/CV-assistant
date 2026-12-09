/** findTextResponses and the response handlers of src/controllers/responsesController, on the fixtures. */
import { beforeAll, describe, expect, it } from 'vitest';

import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { FakeMessage } from '../../../../test/helpers/chatFakes.ts';

import { payloadMessage, runMiddleware, stringParameter, textMessage } from '../../../../test/helpers/chatFakes.ts';
import { RESPONSE_TYPE } from '../../../constants.ts';
import initI18n from '../../../infra/i18n/index.ts';
import findTextResponsesMiddleware from './index.ts';

type Response = {
  content: unknown;
  type: string;
};

beforeAll(async () => {
  await initI18n();
});

async function responsesOf(message: FakeMessage): Promise<Response[]> {
  await runMiddleware(findTextResponsesMiddleware, message);
  return message.responses as Response[];
}

function contents(responses: Response[]): unknown[] {
  return responses.map((response) => response.content);
}

function withIntent(responseId: string, displayName: string, parameters: unknown, language = 'en') {
  return textMessage('text', { intent: { displayName }, language, parameters, responseId });
}

const technology = (value: string) => stringParameter('technology', value);
const company = (value: string) => stringParameter('company', value);
const NO_COMPANY_EXPERIENCE = 'No experience at this company.';

describe('findTextResponses middleware', () => {
  it('translates the responses of a response id in the language of the message', async () => {
    expect(
      contents(await responsesOf(textMessage('', { language: 'fr', responseId: RESPONSE_ID.R_HOBBIES }))),
    ).toStrictEqual(['Robin aime la randonnée fictive.']);
  });

  it('sends both languages for a multilingual response', async () => {
    const [hello] = await responsesOf(textMessage('', { responseId: RESPONSE_ID.R_FIRST_WELCOME }));

    expect(hello).toMatchObject({
      content: { en: expect.any(String) as string, fr: expect.any(String) as string },
      type: RESPONSE_TYPE.TEXT_RESPONSE,
    });
  });

  it('builds the URL of a document', async () => {
    const responses = await responsesOf(textMessage('', { responseId: RESPONSE_ID.R_PDF_VERSION }));

    expect(responses[1]).toStrictEqual({
      content: { fileType: 'pdf', name: 'resume.pdf', url: 'http://localhost:3000/documents/resume.pdf' },
      noScroll: undefined,
      type: RESPONSE_TYPE.FILE,
    });
  });

  it('sends no response for R_EMPTY', async () => {
    expect(await responsesOf(textMessage('', { responseId: RESPONSE_ID.R_EMPTY }))).toStrictEqual([]);
  });

  it('sends the fallback text for an unknown response id', async () => {
    expect(contents(await responsesOf(textMessage('', { responseId: 'R_NOT_AN_ID' })))).toStrictEqual([
      'I did not understand.',
    ]);
  });

  it('answers a smalltalk with its translation', async () => {
    const message = withIntent('R_SMALLTALK-greetings.hello', 'smalltalk.greetings.hello', null);

    expect(contents(await responsesOf(message))).toStrictEqual(['Hello there.']);
  });
});

describe('can work with a technology', () => {
  it.each([
    ['javascript', ['Robin masters JavaScript.', 'Want to see the skills?']],
    ['python', ['Robin knows Python.', 'Want to see the skills?']],
    ['php', ['Robin knows PHP but prefers other tools.', 'Want to see the skills?']],
    ['cobol', ['Robin knows COBOL but does not want to use it.', 'Want to see what Robin prefers?']],
    ['rust', ['Robin does not know Rust yet but can learn it.', 'Want to see the skills?']],
    ['haskell', ['Robin can learn Haskell on a small project.', 'Want to see the skills?']],
    ['fortran', ['Robin does not want to work with Fortran.', 'Want to see what Robin prefers?']],
    ['brainfuck', ['I do not know brainfuck.']],
  ])('answers for %s', async (value, expected) => {
    const message = withIntent('R_CAN_WORK_TECHNOLOGY-x', INTENTS.Q_CAN_WORK_TECHNOLOGY, technology(value));

    expect(contents(await responsesOf(message))).toStrictEqual(expected);
  });
});

describe('did work with a technology', () => {
  it('lists the timeline events that used the technology', async () => {
    const message = withIntent('R_DID_WORK_TECHNOLOGY-python', INTENTS.Q_DID_WORK_TECHNOLOGY, technology('python'));

    expect(contents(await responsesOf(message))).toStrictEqual([
      'Robin used Python 2 times:\n\n- Initech School\n\n- Acme Robotics',
      'Ask me more about Python.',
    ]);
  });

  it('says so when no event used the technology', async () => {
    const message = withIntent('R_DID_WORK_TECHNOLOGY-rust', INTENTS.Q_DID_WORK_TECHNOLOGY, technology('rust'));

    expect(contents(await responsesOf(message))).toStrictEqual(['Robin never used Rust.']);
  });
});

describe('experience in a company', () => {
  it('presents the detailed events of the company asked by Dialogflow', async () => {
    const message = withIntent(
      'R_COMPANY_EXPERIENCE-acme_robotics',
      INTENTS.Q_COMPANY_EXPERIENCE,
      company('acme_robotics'),
    );

    const responses = await responsesOf(message);

    expect(responses.map((response) => response.type)).toStrictEqual([
      RESPONSE_TYPE.TEXT_RESPONSE,
      RESPONSE_TYPE.EVENT,
    ]);
    expect(responses[0]?.content).toBe('Here is the experience at Acme Robotics.');
    expect(responses[1]?.content).toMatchObject({ id: 'acme_robotics_job', title: 'Acme Robotics' });
  });

  it('reads the company of a company button', async () => {
    const message = payloadMessage(`${PAYLOADS.COMPANY_EXPERIENCE}acme_robotics`, {
      responseId: 'R_COMPANY_EXPERIENCE-acme_robotics',
    });

    expect((await responsesOf(message))[1]?.content).toMatchObject({ id: 'acme_robotics_job' });
  });

  it('says there is no experience when the company has no detailed event', async () => {
    const message = withIntent(
      'R_COMPANY_EXPERIENCE-initech_school',
      INTENTS.Q_COMPANY_EXPERIENCE,
      company('initech_school'),
    );

    expect(contents(await responsesOf(message))).toStrictEqual(['No experience at Initech School.']);
  });

  it.each([
    ['a company unknown to the entity', company('hooli')],
    ['a key of every object', company('constructor')],
    ['a message without parameters', undefined],
    ['parameters without a company', technology('react')],
  ])('says there is no experience, without a company, for %s', async (_case, parameters) => {
    const message = withIntent('R_COMPANY_EXPERIENCE-hooli', INTENTS.Q_COMPANY_EXPERIENCE, parameters);

    expect(contents(await responsesOf(message))).toStrictEqual([NO_COMPANY_EXPERIENCE]);
  });

  it('says there is no experience, without a company, for a company button unknown to the entity', async () => {
    const message = payloadMessage(`${PAYLOADS.COMPANY_EXPERIENCE}hooli`, {
      responseId: 'R_COMPANY_EXPERIENCE-hooli',
    });

    expect(contents(await responsesOf(message))).toStrictEqual([NO_COMPANY_EXPERIENCE]);
  });
});
