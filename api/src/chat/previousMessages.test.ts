import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';

import { fakeMessage } from '../../test/helpers/chatFakes.ts';
import { getPreviousMessages } from './previousMessages.ts';

describe('getPreviousMessages', () => {
  it('should give the exchanges before the message, without the times when the page was opened again', () => {
    const summary = fakeMessage({ _id: new Types.ObjectId('0000000000000000000000e1'), responseId: 'R_SUMMARY' });
    const reload = fakeMessage({ _id: new Types.ObjectId('0000000000000000000000e2'), responseId: 'R_EMPTY' });
    const skills = fakeMessage({ _id: new Types.ObjectId('0000000000000000000000e3'), responseId: 'R_SKILLS' });
    const current = fakeMessage({ _id: new Types.ObjectId('0000000000000000000000e4') });

    const previousMessages = getPreviousMessages({ messages: [summary, reload, skills, current] }, current);

    expect(previousMessages).toStrictEqual([summary, skills]);
  });
});
