import { beforeAll, describe, expect, it } from 'vitest';

import { fakeToolContext } from '../../../../test/helpers/fakeToolContext.ts';
import { initI18n } from '../../../infra/i18n.ts';
import { logError } from '../../../utils/logger.ts';
import { buildDisplayedLayouts, DISPLAY_TOOLS, getDisplayedLayouts } from './displayLayout.ts';
import { runToolCall } from './runToolCall.ts';

beforeAll(initI18n);

describe('DISPLAY_TOOLS', () => {
  it('should offer one tool per layout', () => {
    expect(DISPLAY_TOOLS.map(({ name }) => name)).toStrictEqual([
      'show_timeline',
      'show_company_experience',
      'show_skills',
      'show_cv',
      'show_photo',
      'show_contact_form',
      'show_joke',
    ]);
  });

  it('should accept a second layout when it differs from the first', async () => {
    const context = fakeToolContext({ toolCalls: [{ input: {}, name: 'show_timeline' }] });

    const reply = await runToolCall({ id: '1', input: {}, name: 'show_skills' }, DISPLAY_TOOLS, context);

    expect(reply.text).toBe('Done.');
  });

  it('should refuse a layout that the answer already displays, even with other parameters', async () => {
    const context = fakeToolContext({ toolCalls: [{ input: {}, name: 'show_timeline' }] });
    const call = { id: '1', input: { categories: ['reward'] }, name: 'show_timeline' };

    const reply = await runToolCall(call, DISPLAY_TOOLS, context);

    expect(reply.text).toBe('Refused: the answer already displays it.');
  });

  it('should refuse a third layout', async () => {
    const context = fakeToolContext({
      toolCalls: [
        { input: {}, name: 'show_timeline' },
        { input: {}, name: 'show_skills' },
      ],
    });

    const reply = await runToolCall({ id: '1', input: {}, name: 'show_cv' }, DISPLAY_TOOLS, context);

    expect(reply.text).toBe('Refused: an answer displays at most 2 of them.');
  });

  it('should refuse a value that the resources do not hold', async () => {
    const call = { id: '1', input: { company: 'constructor' }, name: 'show_company_experience' };

    const reply = await runToolCall(call, DISPLAY_TOOLS, fakeToolContext());

    expect(reply.text).toMatch(/^Error: invalid input\./);
  });
});

describe('buildDisplayedLayouts', () => {
  it('should build the layouts that the LLM called, in order', () => {
    const responses = buildDisplayedLayouts({
      language: 'en',
      responseId: 'R_LLM',
      toolCalls: [
        { input: { company: 'acme_robotics' }, name: 'show_company_experience' },
        { input: { events: ['globex_mission'] }, name: 'show_timeline' },
      ],
    });

    expect(responses).toMatchObject([
      { content: { id: 'acme_robotics_job' }, type: 'EVENT' },
      { content: { events: [{ id: 'globex_mission' }] }, type: 'TIMELINE' },
    ]);
  });
});

describe('getDisplayedLayouts', () => {
  it('should leave out the calls of the other tools', () => {
    const toolCalls = [
      { input: { query: 'sport' }, name: 'search_knowledge' },
      { input: {}, name: 'show_timeline' },
    ];

    expect(getDisplayedLayouts({ responseId: 'R_LLM', toolCalls })).toMatchObject([{ layout: { name: 'timeline' } }]);
    expect(logError).not.toHaveBeenCalled();
  });

  it.each([
    ['a value that the resources no longer hold', { input: { company: 'closed' }, name: 'show_company_experience' }],
    ['a layout that no longer exists', { input: {}, name: 'show_weather' }],
  ])('should leave out %s, and log it', (_case, call) => {
    expect(getDisplayedLayouts({ responseId: 'R_LLM', toolCalls: [call] })).toStrictEqual([]);
    expect(logError).toHaveBeenCalledExactlyOnceWith({}, expect.any(String), call);
  });

  it('should display a layout when the database did not store its empty input', () => {
    const toolCalls = [{ input: undefined, name: 'show_skills' }];

    expect(getDisplayedLayouts({ responseId: 'R_LLM', toolCalls })).toMatchObject([{ layout: { name: 'skills' } }]);
  });

  it('should display nothing when another answer took the place of the one of the LLM', () => {
    const toolCalls = [{ input: {}, name: 'show_timeline' }];

    expect(getDisplayedLayouts({ responseId: 'R_LLM_TIMEOUT', toolCalls })).toStrictEqual([]);
  });
});
