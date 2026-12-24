/** A component takes its colors and sizes from the tokens: what ESLint refuses, and what stylelint does. */
import path from 'node:path';
import stylelint from 'stylelint';
import { describe, expect, it } from 'vitest';

import { reportedLines, ROOT } from './reportedLines.ts';

const NEW_COMPONENT = 'client/src/components/Other/index.tsx';
const refusedSyntax = (file: string, lines: string[]) => reportedLines('no-restricted-syntax', file, lines.join('\n'));

describe('the tokens in the code', () => {
  const raw = [
    "const COLOR = '#fff';",
    "const veil = 'rgb(0 0 0 / 20%)';",
    'const flash = keyframes`from { color: #ff0000; }`;',
    "const box = <p style={{ background: 'linear-gradient(#111, #222)' }} />;",
    'const layer = { zIndex: 3 };',
    "const text = { fontSize: '13px' };",
    'const under = { zIndex: -1 };',
    "const small = { 'font-size': '.8rem' };",
    'const drawing = <Label fontSize={13} />;',
  ];
  const tokens = [
    "const ink = 'var(--ink-1)';",
    "const size = { fontSize: 'var(--t-ui)', zIndex: 'var(--z-text)' };",
    "const id = '#root';",
    'const title = `Question #${1}`;',
    'const line = <Label fontSize="var(--t-small)" width={13} />;',
  ];

  it.each([NEW_COMPONENT, 'client/src/controllers/Other/styles.ts', 'client/src/styles/other.ts'])(
    'are the only colors and sizes of %s',
    async (file) => {
      await expect(refusedSyntax(file, [...raw, ...tokens])).resolves.toStrictEqual(raw);
    },
  );

  it('are written with their values in the palettes of the head', async () => {
    await expect(refusedSyntax('client/src/styles/headPalettes.ts', raw)).resolves.toStrictEqual([]);
  });

  it('are not asked of a test', async () => {
    await expect(refusedSyntax('client/src/components/Other/index.test.tsx', raw)).resolves.toStrictEqual([]);
  });

  it.each([NEW_COMPONENT, 'admin/src/components/Other/index.tsx'])(
    'leave the ban of React.useMemo in %s',
    async (file) => {
      const code = 'const value = React.useMemo(compute);';
      await expect(refusedSyntax(file, [code])).resolves.toStrictEqual([code]);
    },
  );
});

describe('the tokens in the CSS', () => {
  const raw = [
    'color: #fff;',
    'background: rgb(0 0 0);',
    'border-color: red;',
    'font-size: 12px;',
    'z-index: 3;',
    'transition: color 200ms;',
  ];
  const tokens = [
    'font: inherit;',
    'color: var(--ink-1);',
    'font-size: var(--t-ui);',
    'animation: wait var(--d-wait);',
  ];

  /** The declarations that stylelint refuses in the file, each one alone in its rule. */
  async function refusedCss(file: string, declarations: string[]): Promise<string[]> {
    const [open, close] = file.endsWith('.css') ? ['.other {', '}'] : ['styled.div`', '`;'];
    const code = declarations.map((declaration) => `${open}\n${declaration}\n${close}\n`).join('\n');
    const { results } = await stylelint.lint({ code, codeFilename: path.join(ROOT, file), cwd: ROOT });
    const reported = results.flatMap(({ warnings }) => warnings.map(({ line }) => code.split('\n')[line - 1]));
    return declarations.filter((declaration) => reported.includes(declaration));
  }

  it.each([
    'client/src/components/Other/other.css',
    'client/src/components/Other/styles.ts',
    'client/src/controllers/Other/styles.ts',
    'client/src/styles/other.css',
    'client/src/styles/other.ts',
  ])('are the only colors, sizes, layers and durations of %s', async (file) => {
    await expect(refusedCss(file, [...raw, ...tokens])).resolves.toStrictEqual(raw);
  });
});
