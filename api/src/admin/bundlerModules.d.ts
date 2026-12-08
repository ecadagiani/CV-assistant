// The parts of two untyped modules that reactCompiler.ts uses: adminjs publishes no types for its
// bundler entry point, and @babel/core ships none.

declare module 'adminjs/bundler' {
  /** The rollup bundler of the custom components, a singleton that AdminJS runs when it bundles them. */
  export const componentsBundler: {
    readonly inputOptions: { readonly plugins?: unknown };
    setInputOption: (key: 'plugins', value: unknown[]) => unknown;
  };
}

declare module '@babel/core' {
  type TransformOptions = {
    babelrc: boolean;
    configFile: boolean;
    filename: string;
    parserOpts: { plugins: string[] };
    plugins: [string, object][];
    sourceMaps: boolean;
  };
  /** The map is a source map object that rollup accepts as it is. */
  export function transformAsync(
    code: string,
    options: TransformOptions,
  ): Promise<{ code?: null | string; map?: null | object } | null>;
}
