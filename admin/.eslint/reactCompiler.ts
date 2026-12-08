/**
 * Copy of client/.eslint/reactCompiler.ts: change both files together.
 *
 * ESLint plugin that runs the React Compiler of the build on each file, and reports every component or hook it does
 * not optimize, with the reason the compiler gives.
 */
import type { LoggerEvent } from 'babel-plugin-react-compiler';
import type { AST, Rule } from 'eslint';

import { transformSync } from '@babel/core';
import reactCompilerPlugin from 'babel-plugin-react-compiler';

type FunctionNode = Extract<
  Rule.Node,
  { type: 'ArrowFunctionExpression' | 'FunctionDeclaration' | 'FunctionExpression' }
>;
type Candidate = { name: string; node: FunctionNode };
type Position = { column: number; line: number };
type Location = { end: Position; start: Position };
type FailureEvent = Extract<LoggerEvent, { kind: 'CompileError' | 'CompileSkip' | 'PipelineError' }>;

const isComponentName = (name: string): boolean => /^[A-Z]/.test(name);
const isHookName = (name: string): boolean => /^use[A-Z0-9]/.test(name);

/**
 * Tells whether a node is a function the compiler may compile.
 * @param node - any node
 * @returns true for a function declaration, a function expression or an arrow function
 */
function isFunction(node: Rule.Node | undefined): node is FunctionNode {
  return (
    node?.type === 'ArrowFunctionExpression' ||
    node?.type === 'FunctionDeclaration' ||
    node?.type === 'FunctionExpression'
  );
}

/**
 * Builds the key that matches a function of the ESLint tree with the compiler event about it.
 * @param location - a location of the ESLint tree or of the Babel tree
 * @returns "line:column" of the start of the location
 */
function locationKey(location: Location): string {
  return `${location.start.line}:${location.start.column}`;
}

/**
 * Runs the React Compiler on a file without generating code, and returns the events it logs.
 * @param code - the source of the file
 * @param filename - the path of the file: a .tsx file is parsed with JSX
 * @returns the events of the compiler, of every kind
 */
function compile(code: string, filename: string): LoggerEvent[] {
  const events: LoggerEvent[] = [];
  transformSync(code, {
    babelrc: false,
    code: false,
    configFile: false,
    filename,
    parserOpts: { plugins: filename.endsWith('.tsx') ? ['typescript', 'jsx'] : ['typescript'] },
    plugins: [
      [
        reactCompilerPlugin,
        {
          logger: {
            logEvent: (_filename: null | string, event: LoggerEvent) => {
              events.push(event);
            },
          },
          panicThreshold: 'none',
        },
      ],
    ],
  });
  return events;
}

/**
 * Gives where and why the compiler refused a function.
 * @param event - the failure event of the compiler
 * @returns the location the compiler points at, when it gives one, and the reason
 */
function describeFailure(event: FailureEvent): { location: Location | null; reason: string } {
  switch (event.kind) {
    case 'CompileError': {
      const location = event.detail.primaryLocation();
      const { description, reason } = event.detail;
      return {
        location: typeof location === 'symbol' ? null : location,
        reason: description ? `${reason}. ${description}` : reason,
      };
    }
    case 'CompileSkip':
      return { location: event.loc, reason: event.reason };
    case 'PipelineError':
      return { location: null, reason: event.data };
  }
}

/**
 * Tells whether a compiler event says that a function was not optimized.
 * @param event - an event of the compiler
 * @returns true for an error, a skip or a crash of the compiler pipeline
 */
function isFailure(event: LoggerEvent): event is FailureEvent {
  return event.kind === 'CompileError' || event.kind === 'CompileSkip' || event.kind === 'PipelineError';
}

/**
 * Compiles the file and reports each candidate that the compiler does not optimize.
 * @param context - the context of the rule
 * @param program - the root of the file, where a crash of Babel is reported
 * @param candidates - the hooks, and the components (named, or the anonymous default export) that contain JSX or a
 * hook call
 */
function reportUncompiled(context: Rule.RuleContext, program: AST.Program, candidates: Candidate[]): void {
  let events: LoggerEvent[];
  try {
    events = compile(context.sourceCode.text, context.filename);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    context.report({ data: { reason }, messageId: 'crashed', node: program });
    return;
  }

  const eventsByFunction = new Map<string, LoggerEvent[]>();
  for (const event of events) {
    if (!('fnLoc' in event) || !event.fnLoc) continue;
    const key = locationKey(event.fnLoc);
    eventsByFunction.set(key, [...(eventsByFunction.get(key) ?? []), event]);
  }

  for (const { name, node } of candidates) {
    const nodeEvents = node.loc ? (eventsByFunction.get(locationKey(node.loc)) ?? []) : [];
    if (nodeEvents.some((event) => event.kind === 'CompileSuccess')) continue;
    const failure = nodeEvents.find(isFailure);
    if (!failure) {
      context.report({ data: { name }, messageId: 'skipped', node });
      continue;
    }
    const { location, reason } = describeFailure(failure);
    context.report({
      data: { name, reason },
      messageId: 'failed',
      node,
      ...(location && { loc: { end: location.end, start: location.start } }),
    });
  }
}

const compiled: Rule.RuleModule = {
  create(context) {
    const candidates: Candidate[] = [];
    // functions that contain JSX or a hook call, nested functions included
    const reactFunctions = new Set<FunctionNode>();

    /**
     * Keeps a function named as a component or a hook.
     * @param name - the name of the function, or of the variable it is assigned to
     * @param node - the function
     */
    const addCandidate = (name: string | undefined, node: FunctionNode): void => {
      if (name && (isComponentName(name) || isHookName(name))) candidates.push({ name, node });
    };

    /**
     * Marks every function around a node as containing React code.
     * @param node - a JSX node or a hook call
     */
    const markEnclosingFunctions = (node: Rule.Node): void => {
      for (const ancestor of context.sourceCode.getAncestors(node)) {
        if (isFunction(ancestor as Rule.Node)) reactFunctions.add(ancestor as FunctionNode);
      }
    };

    const onCallExpression: NonNullable<Rule.NodeListener['CallExpression']> = (node) => {
      const { callee } = node;
      const name = callee.type === 'MemberExpression' ? callee.property : callee;
      if (name.type === 'Identifier' && isHookName(name.name)) markEnclosingFunctions(node);
    };

    const onExportDefaultDeclaration: NonNullable<Rule.NodeListener['ExportDefaultDeclaration']> = (node) => {
      // `export default () => …` or `export default function () {}`: the compiler skips a function with no name, so
      // it is a candidate, checked when it contains JSX or a hook call
      const declaration = node.declaration as Rule.Node;
      if (!isFunction(declaration)) return;
      const anonymous = declaration.type === 'ArrowFunctionExpression' || !declaration.id;
      if (anonymous) candidates.push({ name: 'The default export', node: declaration });
    };

    const onFunctionDeclaration: NonNullable<Rule.NodeListener['FunctionDeclaration']> = (node) => {
      // the id is null in `export default function () {}`
      addCandidate((node.id as null | typeof node.id)?.name, node);
    };

    const onVariableDeclarator: NonNullable<Rule.NodeListener['VariableDeclarator']> = (node) => {
      if (node.id.type !== 'Identifier' || !node.init) return;
      // `const X = () => …`, or a function wrapped by one call: `const X = forwardRef(function X() { … })`
      const init = node.init as Rule.Node;
      const fn =
        init.type === 'CallExpression'
          ? (init.arguments as Rule.Node[]).find((argument) => isFunction(argument))
          : init;
      if (isFunction(fn)) addCandidate(node.id.name, fn);
    };

    const onProgramExit: NonNullable<Rule.NodeListener['Program:exit']> = (program) => {
      // a hook is always checked, so that a hook the compiler skips is reported; a component only when it contains
      // JSX or a hook call, as a PascalCase function can be a plain helper
      const toCheck = candidates.filter(({ name, node }) => isHookName(name) || reactFunctions.has(node));
      // no component or hook: Babel does not run
      if (toCheck.length > 0) reportUncompiled(context, program, toCheck);
    };

    return {
      CallExpression: onCallExpression,
      ExportDefaultDeclaration: onExportDefaultDeclaration,
      FunctionDeclaration: onFunctionDeclaration,
      JSXElement: markEnclosingFunctions,
      JSXFragment: markEnclosingFunctions,
      'Program:exit': onProgramExit,
      VariableDeclarator: onVariableDeclarator,
    };
  },
  meta: {
    docs: { description: 'Require every component and hook to be optimized by React Compiler' },
    messages: {
      crashed: 'React Compiler cannot read this file: {{reason}}',
      failed: '{{name}} is not optimized by React Compiler: {{reason}}',
      skipped: '{{name}} is skipped by React Compiler',
    },
    schema: [],
    type: 'problem',
  },
};

export default { rules: { compiled } };
