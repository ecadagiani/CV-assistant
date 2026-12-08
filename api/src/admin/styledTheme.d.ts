import type { Theme } from '@adminjs/design-system';

// The theme that the styles of the admin components read: the design system declares it in a file it does not publish.
declare module 'styled-components' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type -- a declaration merge needs an interface
  export interface DefaultTheme extends Theme {}
}
