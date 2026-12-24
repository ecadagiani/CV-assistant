/** For the tests of the config: a file that does not exist, linted by one rule with the options of the config. */
import type { Linter as LinterType } from 'eslint';

import { ESLint, Linter } from 'eslint';
import { importX } from 'eslint-plugin-import-x';
import path from 'node:path';

export const ROOT = path.join(import.meta.dirname, '..');
const CLIENT_SRC = path.join(ROOT, 'client/src');
const eslint = new ESLint({ cwd: ROOT });
const linter = new Linter({ cwd: ROOT });

/** Finds every import of the client, whether its file exists or not: a folder stands for its index. */
const resolver = {
  interfaceVersion: 3,
  name: 'any-file',
  resolve(source: string, importer: string) {
    const file = source.startsWith('src/')
      ? path.join(CLIENT_SRC, source.slice('src/'.length))
      : path.resolve(path.dirname(importer), source);
    return { found: true, path: path.extname(file) ? file : path.join(file, 'index.ts') };
  },
};

/** The lines of `code` that the rule reports, as the config sets it for this file: a path from the root. */
export async function reportedLines(rule: string, file: string, code: string): Promise<string[]> {
  const filename = path.join(ROOT, file);
  const config = (await eslint.calculateConfigForFile(filename)) as LinterType.Config;
  const options = config.rules?.[rule];
  if (!options) return [];
  const messages = linter.verify(
    code,
    {
      files: ['**/*.{ts,tsx}'],
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      plugins: { 'import-x': importX as unknown as NonNullable<LinterType.Config['plugins']>[string] },
      rules: { [rule]: options },
      settings: { 'import-x/resolver-next': [resolver] },
    },
    { filename },
  );
  const fatal = messages.find((message) => message.fatal);
  if (fatal) throw new Error(fatal.message);
  return [...new Set(messages.map(({ line }) => code.split('\n')[line - 1] ?? ''))];
}
