import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { componentLoader } from './components.ts';

const COMPONENTS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'components');

describe('componentLoader', () => {
  // React Compiler, the React lint rules and the browser import zone apply to that folder only
  it('loads every component from the components folder', () => {
    const outside = Object.values(componentLoader.getComponents()).filter(
      (file) => !file.startsWith(COMPONENTS_DIR + path.sep),
    );

    expect(outside).toStrictEqual([]);
  });
});
