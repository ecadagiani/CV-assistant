import { describe, expect, it } from 'vitest';

import { reportedLines } from './reportedLines.ts';

const refusedByZones = (file: string, lines: string[]) =>
  reportedLines('import-x/no-restricted-paths', file, lines.join('\n'));

const ENGINE = ["import { createHead } from 'src/headEngine';", "const engine = import('src/headEngine');"];
const LOOP = "import { createLoop } from 'src/headEngine/loop.ts';";
const TYPES = "import { HeadInput } from 'src/headEngine/types.ts';";

describe('the zones of the 3D head', () => {
  it.each(['client/src/styles/other.ts', 'client/src/features/head/Head.tsx'])(
    'let %s import its types, not its engine, even with import()',
    async (file) => {
      await expect(refusedByZones(file, [...ENGINE, LOOP, TYPES])).resolves.toStrictEqual([...ENGINE, LOOP]);
    },
  );

  it('keep it out of the app, which would load it before the first text', async () => {
    await expect(refusedByZones('client/src/app/Other.tsx', ENGINE)).resolves.toStrictEqual(ENGINE);
  });

  it('let its canvas run it', async () => {
    const file = 'client/src/features/head/HeadCanvas/index.tsx';
    await expect(refusedByZones(file, [...ENGINE, LOOP, TYPES])).resolves.toStrictEqual([]);
  });

  it('keep the chat out of it', async () => {
    const chat = ["import { messagesState } from 'src/store/messages.ts';", "import { x } from '../../utils/x.ts';"];
    const own = ["import { mix } from '../math.ts';", "import { createLoop } from 'src/headEngine/loop.ts';"];
    await expect(refusedByZones('client/src/headEngine/face/index.ts', [...chat, ...own])).resolves.toStrictEqual(chat);
  });
});

describe('the zones of the features', () => {
  const OTHER = "import Conversation from 'src/features/conversation/Conversation.tsx';";
  const ALLOWED = [
    "import Button from 'src/ui/Button';",
    "import { conversationState } from 'src/store/conversation.ts';",
  ];

  it('keep a feature out of another one', async () => {
    const file = 'client/src/features/composer/Other.tsx';
    await expect(refusedByZones(file, [OTHER, ...ALLOWED])).resolves.toStrictEqual([OTHER]);
  });

  it('let the app put them together', async () => {
    await expect(refusedByZones('client/src/app/Other.tsx', [OTHER, ...ALLOWED])).resolves.toStrictEqual([]);
  });
});
