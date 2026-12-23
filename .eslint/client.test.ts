import { describe, expect, it } from 'vitest';

import { reportedLines } from './reportedLines.ts';

const refusedByZones = (file: string, lines: string[]) =>
  reportedLines('import-x/no-restricted-paths', file, lines.join('\n'));

const ENGINE = ["import { createHead } from 'src/head';", "const engine = import('src/head');"];
const LOOP = "import { createLoop } from 'src/head/loop.ts';";
const TYPES = "import { HeadInput } from 'src/head/types.ts';";

describe('the zones of the 3D head', () => {
  it.each(['client/src/components/Other/index.tsx', 'client/src/controllers/Head/index.tsx'])(
    'let %s import its types, not its engine, even with import()',
    async (file) => {
      await expect(refusedByZones(file, [...ENGINE, LOOP, TYPES])).resolves.toStrictEqual([...ENGINE, LOOP]);
    },
  );

  it('let its canvas run it', async () => {
    const file = 'client/src/components/HeadCanvas/index.tsx';
    await expect(refusedByZones(file, [...ENGINE, LOOP, TYPES])).resolves.toStrictEqual([]);
  });

  it('keep the chat out of it', async () => {
    const chat = ["import { messagesState } from 'src/store/messages.ts';", "import { x } from '../../utils/x.ts';"];
    const own = ["import { mix } from '../math.ts';", "import { createLoop } from 'src/head/loop.ts';"];
    await expect(refusedByZones('client/src/head/face/index.ts', [...chat, ...own])).resolves.toStrictEqual(chat);
  });
});
