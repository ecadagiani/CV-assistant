import { bundle } from '@adminjs/bundler';

import { componentLoader } from '../src/admin/components.ts';
import { registerReactCompiler } from '../src/admin/reactCompiler.ts';

// WARNING: this not work (in "^3.0.0"), when you use `window.AdminJS.env` in components

registerReactCompiler();

void (async () => {
  await bundle({
    componentLoader,
    destinationDir: '.adminjs',
  });
})();
