/** The display tools, called as the model calls them, on the layouts of the fixtures. */
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { fakeContext } from '../../../../../test/helpers/fakeTools.ts';
import { RESPONSE_TYPE } from '../../../../constants.ts';
import initI18n from '../../../../infra/i18n/index.ts';
import { logError } from '../../../../utils/logger/index.ts';
import { LAYOUTS } from '../../../responsesController/layouts/registry.ts';
import { runToolCall } from '../runToolCall.ts';
import { buildDisplayedLayouts, DISPLAY_TOOLS, getDisplayedLayouts } from './index.ts';

vi.mock('../../../../utils/logger/index.ts');

beforeAll(async () => {
  await initI18n();
});

/** Runs the calls on one answer, and returns its message with the replies to the model. */
async function display(...calls: [name: string, input: unknown][]) {
  const context = fakeContext({ responseId: RESPONSE_ID.R_LLM });
  const replies: string[] = [];
  for (const [name, input] of calls) {
    const { text } = await runToolCall({ id: 'call', input, name }, DISPLAY_TOOLS, context);
    replies.push(text);
  }
  return { message: context.message, replies };
}

describe('DISPLAY_TOOLS', () => {
  it('holds an action for each layout of the registry', () => {
    expect(DISPLAY_TOOLS.map(({ kind, name }) => [kind, name])).toStrictEqual(
      LAYOUTS.map(({ name }) => ['action', `show_${name}`]),
    );
  });

  it('displays the layouts called, in order', async () => {
    const { message, replies } = await display(
      ['show_company_experience', { company: 'acme_robotics' }],
      ['show_timeline', { events: ['globex_mission'] }],
    );

    expect(replies).toStrictEqual(['Done.', 'Done.']);
    expect(buildDisplayedLayouts(message)).toMatchObject([
      { content: { id: 'acme_robotics_job' }, type: RESPONSE_TYPE.EVENT },
      { content: { events: [{ id: 'globex_mission' }] }, type: RESPONSE_TYPE.TIMELINE },
    ]);
  });

  it('refuses a layout that the answer already displays, even with other parameters', async () => {
    const { message, replies } = await display(['show_timeline', {}], ['show_timeline', { categories: ['reward'] }]);

    expect(replies[1]).toBe('Refused: the answer already displays it.');
    expect(message.toolCalls).toStrictEqual([{ input: {}, name: 'show_timeline' }]);
  });

  it('refuses a third layout', async () => {
    const { message, replies } = await display(['show_timeline', {}], ['show_skills', {}], ['show_cv', {}]);

    expect(replies[2]).toBe('Refused: an answer displays at most 2 of them.');
    expect(getDisplayedLayouts(message).map(({ layout }) => layout.name)).toStrictEqual(['timeline', 'skills']);
  });

  it('refuses a value that the resources do not hold', async () => {
    const { message, replies } = await display(['show_company_experience', { company: 'constructor' }]);

    expect(replies[0]).toContain('Error: invalid input.');
    expect(message.toolCalls).toStrictEqual([]);
  });
});

describe('getDisplayedLayouts', () => {
  const timelineCall = { input: {}, name: 'show_timeline' };

  it('leaves out the calls of other tools, and the values that the resources no longer hold', () => {
    const toolCalls = [
      { input: { query: 'sport' }, name: 'search_knowledge' },
      { input: { company: 'a_company_removed' }, name: 'show_company_experience' },
      { input: {}, name: 'show_a_layout_removed' },
      timelineCall,
    ];

    const displayed = getDisplayedLayouts({ responseId: RESPONSE_ID.R_LLM, toolCalls });

    expect(displayed.map(({ layout }) => layout.name)).toStrictEqual(['timeline']);
    // the two layouts removed, not the search
    expect(vi.mocked(logError).mock.calls.map(([, , details]) => details)).toStrictEqual(toolCalls.slice(1, 3));
  });

  it('displays a layout whose empty input was not stored', () => {
    const displayed = getDisplayedLayouts({
      responseId: RESPONSE_ID.R_LLM,
      toolCalls: [{ input: undefined, name: 'show_skills' }],
    });

    expect(displayed.map(({ layout }) => layout.name)).toStrictEqual(['skills']);
  });

  it('displays nothing under the answer that replaced the one of the LLM', () => {
    expect(getDisplayedLayouts({ responseId: RESPONSE_ID.R_LLM_TIMEOUT, toolCalls: [timelineCall] })).toStrictEqual([]);
  });
});
