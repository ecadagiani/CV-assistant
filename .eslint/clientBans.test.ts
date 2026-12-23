import { describe, expect, it } from 'vitest';

import { reportedLines } from './reportedLines.ts';

const restrictedImports = (file: string, code: string) => reportedLines('no-restricted-imports', file, code);

describe('the client chunks', () => {
  it('lets the head be loaded with import() only', async () => {
    const code = [
      "import HeadCanvas from 'src/components/HeadCanvas';",
      "const Lazy = lazy(() => import('src/components/HeadCanvas'));",
    ].join('\n');
    await expect(restrictedImports('client/src/controllers/Head/index.tsx', code)).resolves.toStrictEqual([
      "import HeadCanvas from 'src/components/HeadCanvas';",
    ]);
  });

  it('keeps every package out of the engine of the head, not its own files', async () => {
    const packages = ["import { atom } from 'jotai';", "import { css } from 'styled-components';", "import 'react';"];
    const own = ["import { mix } from '../math.ts';", "import { createLoop } from 'src/head/loop.ts';"];
    const code = [...packages, ...own].join('\n');
    await expect(restrictedImports('client/src/head/face/index.ts', code)).resolves.toStrictEqual(packages);
  });

  it.each([
    'client/src/controllers/Other/index.tsx',
    'client/src/store/other.ts',
    'client/src/components/Other/other.test.ts',
  ])('bans the whole lodash in %s, not one function', async (file) => {
    const code = "import { last } from 'lodash';\nimport debounce from 'lodash/debounce';";
    await expect(restrictedImports(file, code)).resolves.toStrictEqual(["import { last } from 'lodash';"]);
  });

  it.each(['client/src/controllers/Other/index.tsx', 'client/src/components/Other/other.test.tsx'])(
    'bans the memoization of React in %s, not its other hooks',
    async (file) => {
      const code = "import { useMemo } from 'react';\nimport { useState } from 'react';";
      await expect(restrictedImports(file, code)).resolves.toStrictEqual(["import { useMemo } from 'react';"]);
    },
  );

  it('bans the whole of React in a folder that holds no UI', async () => {
    const code = "import { useState } from 'react';";
    await expect(restrictedImports('client/src/store/other.ts', code)).resolves.toStrictEqual([code]);
  });

  it.each(['client/src/services/other.ts', 'client/src/components/Other/other.test.tsx'])(
    'bans the whole zod in %s, not zod/mini',
    async (file) => {
      const code = "import { z } from 'zod';\nimport * as mini from 'zod/mini';";
      await expect(restrictedImports(file, code)).resolves.toStrictEqual(["import { z } from 'zod';"]);
    },
  );

  it.each(['api/src/other.ts', 'admin/src/other.ts'])('lets %s import the whole lodash', async (file) => {
    await expect(restrictedImports(file, "import _ from 'lodash';")).resolves.toStrictEqual([]);
  });
});
