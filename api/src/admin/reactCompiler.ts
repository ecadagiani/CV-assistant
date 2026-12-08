import type { Logger, PluginOptions } from 'babel-plugin-react-compiler';

import { transformAsync } from '@babel/core';
import { componentsBundler } from 'adminjs/bundler';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The browser components of the admin: the only files that the compiler transforms. */
const COMPONENTS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'components');

const PLUGIN_NAME = 'react-compiler';

/**
 * Options of React Compiler for the admin components. They run on the React 18 that the AdminJS
 * bundle provides, so the compiled code imports its memo cache from react-compiler-runtime.
 */
export const reactCompilerOptions = { target: '18' } as const satisfies PluginOptions;

/** The rollup plugin, reduced to what this file defines: a transform hook. */
type ReactCompilerRollupPlugin = {
  name: string;
  transform: (code: string, id: string) => Promise<{ code: string; map: null | object | undefined } | null>;
};

/**
 * Builds the rollup plugin that runs React Compiler on each component of `components/`, before the
 * Babel plugin of AdminJS strips TypeScript and JSX. A component the compiler cannot compile is left
 * as it is. The logger receives the compiler events (CompileSuccess, CompileError...).
 */
export function createReactCompilerPlugin({ logger }: { logger?: Logger } = {}): ReactCompilerRollupPlugin {
  return {
    name: PLUGIN_NAME,
    async transform(code, id) {
      if (!id.startsWith(COMPONENTS_DIR + path.sep) || !/\.tsx?$/.test(id)) return null;
      const result = await transformAsync(code, {
        babelrc: false,
        configFile: false,
        filename: id,
        parserOpts: { plugins: ['typescript', 'jsx'] },
        plugins: [['babel-plugin-react-compiler', { ...reactCompilerOptions, ...(logger && { logger }) }]],
        sourceMaps: true,
      });
      return result?.code ? { code: result.code, map: result.map } : null;
    },
  };
}

/**
 * Adds the React Compiler plugin in front of the plugins of AdminJS's components bundler, once:
 * call it before AdminJS bundles the components (initialize, watch, or @adminjs/bundler).
 */
export function registerReactCompiler(): void {
  const { plugins } = componentsBundler.inputOptions;
  const current = Array.isArray(plugins) ? (plugins as unknown[]) : [];
  const isRegistered = current.some(
    (plugin) => typeof plugin === 'object' && plugin !== null && 'name' in plugin && plugin.name === PLUGIN_NAME,
  );
  if (isRegistered) return;
  componentsBundler.setInputOption('plugins', [createReactCompilerPlugin(), ...current]);
}
