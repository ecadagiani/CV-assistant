import type { LoggerEvent } from 'babel-plugin-react-compiler';

import { componentsBundler } from 'adminjs/bundler';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { createReactCompilerPlugin, registerReactCompiler } from './reactCompiler.ts';

const ADMIN_DIR = path.dirname(fileURLToPath(import.meta.url));
const COMPONENTS_DIR = path.join(ADMIN_DIR, 'components');

const COUNTER_SOURCE = `
import React, { useState } from 'react';

export function Counter({ step }: { step: number }) {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(count + step)}>{count}</button>;
}
`;

describe('createReactCompilerPlugin', () => {
  it('compiles a component of the components folder with the memo cache of react-compiler-runtime', async () => {
    const result = await createReactCompilerPlugin().transform(
      COUNTER_SOURCE,
      path.join(COMPONENTS_DIR, 'Counter.tsx'),
    );

    expect(result?.code).toContain('from "react-compiler-runtime"');
    expect(result?.code).toMatch(/_c\(\d+\)/);
  });

  it('leaves the files outside the components folder to the other plugins', async () => {
    const plugin = createReactCompilerPlugin();

    await expect(plugin.transform(COUNTER_SOURCE, path.join(ADMIN_DIR, 'Counter.tsx'))).resolves.toBeNull();
    await expect(plugin.transform('.a {}', path.join(COMPONENTS_DIR, 'style.css'))).resolves.toBeNull();
  });
});

// Regression guard: a component that React Compiler cannot compile, or does not recognize as a
// component, is left unoptimized without any error in the build. This test fails instead: the
// compiler event names the reason, and a file where it compiled nothing is reported too.
describe('React Compiler on the admin components', () => {
  /** Files without any component for the compiler: no hook and no JSX. */
  const NOTHING_TO_COMPILE = [path.join('semanticCache', 'SemanticCacheListResponseExample.tsx')];

  const componentFiles = readdirSync(COMPONENTS_DIR, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith('.tsx') && !NOTHING_TO_COMPILE.includes(file));

  it('finds the components', () => {
    expect(componentFiles.length).toBeGreaterThan(0);
  });

  it.each(componentFiles)('compiles %s', async (file) => {
    const errors: LoggerEvent[] = [];
    let compiled = 0;
    const plugin = createReactCompilerPlugin({
      logger: {
        logEvent: (_filename, event) => {
          if (event.kind === 'CompileSuccess') compiled += 1;
          if (event.kind === 'CompileError' || event.kind === 'PipelineError') errors.push(event);
        },
      },
    });

    const filePath = path.join(COMPONENTS_DIR, file);
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- a file listed from the components folder
    await plugin.transform(readFileSync(filePath, 'utf8'), filePath);

    expect(errors).toStrictEqual([]);
    expect(compiled).toBeGreaterThan(0);
  });
});

describe('registerReactCompiler', () => {
  it('adds the plugin once, in front of the plugins of AdminJS', () => {
    registerReactCompiler();
    registerReactCompiler();

    const plugins = componentsBundler.inputOptions.plugins as { name: string }[];
    expect(plugins[0]?.name).toBe('react-compiler');
    expect(plugins.filter((plugin) => plugin.name === 'react-compiler')).toHaveLength(1);
  });
});
