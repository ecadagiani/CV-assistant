// Copy of client/.eslint/reactCompiler.test.ts: change both files together.
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, it } from 'vitest';

import reactCompiler from './reactCompiler.ts';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
  // the code under test disables a react-hooks rule: it only needs to exist
  linterOptions: { reportUnusedDisableDirectives: 'off' },
  plugins: { 'react-hooks': { rules: { 'exhaustive-deps': { create: () => ({}) } } } },
});

const filename = 'Component.tsx';

ruleTester.run('react-compiler/compiled', reactCompiler.rules.compiled, {
  invalid: [
    {
      code: `
        import { useEffect } from 'react';
        function Title({ text }: { text: string }) {
          // eslint-disable-next-line react-hooks/exhaustive-deps
          useEffect(() => { document.title = text; }, []);
          return <h1>{text}</h1>;
        }`,
      errors: [{ line: 4, messageId: 'failed' }],
      filename,
    },
    {
      code: `
        function Title({ text }: { text: string }) {
          'use no memo';
          return <h1>{text}</h1>;
        }`,
      errors: [{ data: { name: 'Title' }, messageId: 'skipped' }],
      filename,
    },
    {
      code: `
        import { useThree } from '@react-three/fiber';
        function Camera() {
          const { camera } = useThree();
          camera.position.x = 1;
          return null;
        }`,
      errors: [{ line: 5, messageId: 'failed' }],
      filename,
    },
    {
      code: `
        function List({ items }: { items: string[] }) {
          function Item({ text }: { text: string }) {
            return <li>{text}</li>;
          }
          return <ul>{items.map((text) => <Item key={text} text={text} />)}</ul>;
        }`,
      errors: [{ data: { name: 'Item' }, messageId: 'skipped' }],
      filename,
    },
    {
      // no hook call and no JSX: the compiler skips it, so the function it returns changes on every render
      code: `
        export const useLogger = (prefix: string) => (text: string) => {
          console.log(prefix, text);
        };`,
      errors: [{ data: { name: 'useLogger' }, messageId: 'skipped' }],
      filename: 'useLogger.ts',
    },
    {
      // no name: the compiler does not see a component
      code: `
        export default () => <h1>Title</h1>;`,
      errors: [{ data: { name: 'The default export' }, messageId: 'skipped' }],
      filename,
    },
    {
      code: `
        import { useState } from 'react';
        export default function () {
          const [count] = useState(0);
          return <p>{count}</p>;
        }`,
      errors: [{ data: { name: 'The default export' }, messageId: 'skipped' }],
      filename,
    },
  ],
  valid: [
    {
      // an anonymous default export with no JSX and no hook call is not a component
      code: `
        export default () => 42;`,
      filename: 'answer.ts',
    },
    {
      code: `
        export function Title({ text }: { text: string }) {
          return <h1>{text}</h1>;
        }`,
      filename,
    },
    {
      code: `
        import { useState } from 'react';
        export const useToggle = () => {
          const [on, setOn] = useState(false);
          return { on, toggle: () => { setOn(!on); } };
        };`,
      filename: 'useToggle.ts',
    },
    {
      // no JSX and no hook call: not a component, the compiler does not run
      code: `
        export function Greeting(name: string) {
          return \`Hello \${name}\`;
        }`,
      filename: 'greeting.ts',
    },
  ],
});
