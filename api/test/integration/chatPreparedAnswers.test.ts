/** Answers that the site prepares, without the LLM: a command, the career. The others have a file of their own. */
import { describe, expect, it } from 'vitest';

import { INTENTS } from '#resources/constants/intents.ts';
import { makePayloadCompanyExperience, PAYLOADS } from '#resources/constants/payloads.ts';

import { contentOf } from './helpers/chatEvents.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { detectDialogflowIntent, scriptIntent } from './helpers/fakeDialogflow.ts';
import { ask, click, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

describe('a command', () => {
  it('should be answered without Dialogflow', async () => {
    const visitor = await connectVisitor();

    const { answer } = await ask(visitor, 'ping');

    expect(detectDialogflowIntent).not.toHaveBeenCalled();
    expect(answer.responses.map(contentOf)).toStrictEqual(['Test received.']);
  });
});

describe('the career', () => {
  it('should tell the studies from the work, in a timeline and in the card of a company', async () => {
    const visitor = await connectVisitor();

    const { answer: degrees } = await click(visitor, { payload: PAYLOADS.DEGREE, text: 'Degrees' });
    const { answer: acme } = await click(visitor, {
      payload: makePayloadCompanyExperience('acme_robotics'),
      text: 'Acme Robotics',
    });

    expect(degrees.responses.map(contentOf)).toContainEqual(
      expect.objectContaining({ events: [expect.objectContaining({ id: 'initech_degree', kind: 'study' })] }),
    );
    expect(acme.responses.map(contentOf)).toContainEqual(
      expect.objectContaining({ id: 'acme_robotics_job', kind: 'work' }),
    );
  });

  it('should say that there is no experience when the company is not in the CV', async () => {
    const visitor = await connectVisitor();
    scriptIntent(INTENTS.Q_COMPANY_EXPERIENCE, { company: { stringValue: 'hooli' } });

    const { answer } = await ask(visitor, 'Did Robin work at Hooli?');

    expect(answer.responses.map(contentOf)).toStrictEqual(['No experience at this company.']);
  });
});
