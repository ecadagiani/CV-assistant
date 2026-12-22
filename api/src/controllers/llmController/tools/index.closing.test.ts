/** streamWithTools, when the requests allowed end without text: the closing request, where the model can only write. */
import { describe, expect, it, vi } from 'vitest';

import { answer, text, turnOf } from '../../../../test/helpers/scriptedAnswer.ts';
import { TEXT_MISSING } from './index.ts';

vi.mock('./registry.ts', async () => {
  const { lookup, mark } = await import('../../../../test/helpers/fakeTools.ts');
  return { TOOLS: [lookup, mark] };
});

describe('streamWithTools, closing request', () => {
  it('asks for the text alone when the last request allowed only called an action', async () => {
    const { events, requests, toolCalls } = await answer([
      [turnOf(['lookup', { word: 'zebu' }])],
      [turnOf(['mark', { color: 'blue' }])],
      [text('A zebu.')],
    ]);

    expect(requests).toHaveLength(3);
    expect(requests[2]).toStrictEqual({
      ...requests[0],
      rounds: [
        { results: [{ callId: 'call-0', text: 'found zebu' }], turn: 'the turn' },
        {
          results: [{ callId: 'call-0', text: `Done.\n${TEXT_MISSING}` }],
          turn: 'the turn',
          withheldTools: ['lookup'],
        },
      ],
      withheldTools: ['lookup', 'mark'],
    });
    expect(events).toStrictEqual([text('A zebu.')]);
    expect(toolCalls.map(({ name }) => name)).toStrictEqual(['lookup', 'mark']);
  });

  it('says once, after the results of a turn without text, that the text is missing', async () => {
    const { requests } = await answer([[turnOf(['mark', {}], ['mark', { color: 'green' }])], [text('Blue.')]]);

    const results = requests[1]?.rounds?.[0]?.results.map((result) => result.text);
    expect(results).toStrictEqual(['Done.', expect.stringMatching(/^Error: invalid input\./)]);
    expect(results?.[1]?.endsWith(`\n${TEXT_MISSING}`)).toBe(true);
  });

  it('does not say it beside the result of a lookup, nor after a text', async () => {
    const lookupAndAction = [turnOf(['lookup', { word: 'zebu' }], ['mark', {}])];

    const silent = await answer([lookupAndAction, [text('A zebu.')]]);
    const written = await answer([[text('Let me see.'), ...lookupAndAction], [text('A zebu.')]]);

    for (const { requests } of [silent, written]) {
      expect(requests[1]?.rounds?.[0]?.results.map((result) => result.text)).toStrictEqual(['found zebu', 'Done.']);
    }
  });

  it.each([
    ['called an action', [turnOf(['mark', {}])]],
    ['neither wrote nor called', [text('\n')]],
  ])('sends the closing request even without rounds, when the model %s', async (_case, turn) => {
    const { events, requests } = await answer([turn, [text('An answer.')]], { maxRounds: 0 });

    expect(requests.map(({ withheldTools }) => withheldTools)).toStrictEqual([[], ['mark']]);
    expect(events.at(-1)).toStrictEqual(text('An answer.'));
  });

  it('sends the closing request once, even when it writes nothing and calls a tool', async () => {
    const action = [turnOf(['mark', {}])];

    const { events, requests, toolCalls } = await answer([action, action, action, action]);

    expect(requests).toHaveLength(3);
    expect(events).toStrictEqual([]);
    // nothing of the closing request runs
    expect(toolCalls).toHaveLength(2);
  });
});
