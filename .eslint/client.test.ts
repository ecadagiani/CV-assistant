import type { Linter as LinterType } from 'eslint';

import { ESLint, Linter } from 'eslint';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.join(import.meta.dirname, '..');
const eslint = new ESLint({ cwd: ROOT });
const linter = new Linter();

/** The imports of `code` that no-restricted-imports reports, with the rule as the config gives it to `file`. */
async function restrictedImports(file: string, code: string) {
  const config = (await eslint.calculateConfigForFile(path.join(ROOT, file))) as LinterType.Config;
  const rule = config.rules?.['no-restricted-imports'];
  if (!rule) return [];
  const messages = linter.verify(code, {
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    rules: { 'no-restricted-imports': rule },
  });
  return messages.map(({ line }) => code.split('\n')[line - 1]);
}

describe('the client chunks', () => {
  it.each([
    ['client/src/utils/other.ts', "import { Vector3 } from 'three';"],
    ['client/src/controllers/Other/index.tsx', "import { Canvas } from '@react-three/fiber';"],
    ['client/src/components/Other/index.tsx', "import { MarchingCubes } from '@react-three/drei';"],
    ['client/src/components/Other/other.test.tsx', "import { Color } from 'three';"],
  ])('bans in %s the static import `%s`', async (file, code) => {
    await expect(restrictedImports(file, code)).resolves.toStrictEqual([code]);
  });

  it('lets a controller import react-lava-lamp, which loads three.js with import()', async () => {
    const code = "import { LavaLamp } from 'react-lava-lamp';";
    await expect(restrictedImports('client/src/controllers/Other/index.tsx', code)).resolves.toStrictEqual([]);
  });

  it('lets the head be loaded with import() only', async () => {
    const code = [
      "import HeadCanvas from 'src/components/HeadCanvas';",
      "const Lazy = lazy(() => import('src/components/HeadCanvas'));",
    ].join('\n');
    await expect(restrictedImports('client/src/controllers/Head/index.tsx', code)).resolves.toStrictEqual([
      "import HeadCanvas from 'src/components/HeadCanvas';",
    ]);
  });

  it.each(['client/src/controllers/Head/index.tsx', 'client/src/styles/other.ts', 'client/src/store/other.ts'])(
    'lets %s import the types of the head, not its engine',
    async (file) => {
      const engine = ["import { createHead } from 'src/head';", "import { createLoop } from '../head/loop.ts';"];
      const types = ["import { HeadInput } from 'src/head/types';", "import { Slot } from '../head/types.ts';"];
      await expect(restrictedImports(file, [...engine, ...types].join('\n'))).resolves.toStrictEqual(engine);
    },
  );

  it.each(['client/src/components/HeadCanvas/index.tsx', 'client/src/head/face/index.ts'])(
    'lets %s import the engine of the head',
    async (file) => {
      await expect(restrictedImports(file, "import { createHead } from 'src/head';")).resolves.toStrictEqual([]);
    },
  );

  it('keeps a component named Head out of the ban on src/head', async () => {
    const code = "import Head from 'src/controllers/Head';";
    await expect(restrictedImports('client/src/controllers/Chat/index.tsx', code)).resolves.toStrictEqual([]);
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

  it.each(['client/src/store/other.ts', 'client/src/head/other.ts'])(
    'bans the whole of React in %s, whose folder holds no UI',
    async (file) => {
      const code = "import { useState } from 'react';";
      await expect(restrictedImports(file, code)).resolves.toStrictEqual([code]);
    },
  );

  it.each(['api/src/other.ts', 'admin/src/other.ts'])('lets %s import the whole lodash', async (file) => {
    await expect(restrictedImports(file, "import _ from 'lodash';")).resolves.toStrictEqual([]);
  });
});
