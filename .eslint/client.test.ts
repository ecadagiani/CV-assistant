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
    ['client/src/components/Other/index.tsx', "import LavaLamp from '../Scene3D/LavaLamp';"],
    ['client/src/controllers/Other/index.tsx', "import Scene3D from '../../components/Scene3D';"],
    ['client/src/controllers/Other/index.tsx', "import Scene3D from 'src/components/Scene3D';"],
    ['client/src/controllers/Other/index.tsx', "import LavaLamp from 'src/components/Scene3D/LavaLamp';"],
    ['client/src/utils/other.ts', "import { Vector3 } from 'three';"],
    ['client/src/controllers/Other/index.tsx', "import { Canvas } from '@react-three/fiber';"],
  ])('bans in %s the static import `%s`', async (file, code) => {
    await expect(restrictedImports(file, code)).resolves.toStrictEqual([code]);
  });

  it('lets a controller load Scene3D with import()', async () => {
    const code = "const Scene3D = import('src/components/Scene3D');";
    await expect(restrictedImports('client/src/controllers/Other/index.tsx', code)).resolves.toStrictEqual([]);
  });

  it('lets the files of Scene3D import three.js and each other', async () => {
    const code = "import { Vector3 } from 'three';\nimport Ground from './Ground';";
    await expect(restrictedImports('client/src/components/Scene3D/Other.tsx', code)).resolves.toStrictEqual([]);
  });

  it.each([
    'client/src/controllers/Other/index.tsx',
    'client/src/store/other.ts',
    'client/src/components/Scene3D/Other.tsx',
    'client/src/components/Other/other.test.ts',
  ])('bans the whole lodash in %s, not one function', async (file) => {
    const code = "import { last } from 'lodash';\nimport debounce from 'lodash/debounce';";
    await expect(restrictedImports(file, code)).resolves.toStrictEqual(["import { last } from 'lodash';"]);
  });

  it.each([
    'client/src/controllers/Other/index.tsx',
    'client/src/components/Scene3D/Other.tsx',
    'client/src/components/Other/other.test.tsx',
  ])('bans the memoization of React in %s, not its other hooks', async (file) => {
    const code = "import { useMemo } from 'react';\nimport { useState } from 'react';";
    await expect(restrictedImports(file, code)).resolves.toStrictEqual(["import { useMemo } from 'react';"]);
  });

  it('bans the whole of React in a folder that holds no UI', async () => {
    const code = "import { useState } from 'react';";
    await expect(restrictedImports('client/src/store/other.ts', code)).resolves.toStrictEqual([code]);
  });

  it.each(['api/src/other.ts', 'admin/src/other.ts'])('lets %s import the whole lodash', async (file) => {
    await expect(restrictedImports(file, "import _ from 'lodash';")).resolves.toStrictEqual([]);
  });
});
