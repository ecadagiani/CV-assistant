import { bundle } from '@adminjs/bundler';

import { componentLoader } from '../src/admin/components.ts';

// WARNING: this not work (in "^3.0.0"), when you use `window.AdminJS.env` in components

void (async () => {
  await bundle({
    componentLoader,
    destinationDir: '.adminjs',
  });
})();
