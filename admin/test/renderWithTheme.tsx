import type { ReactElement } from 'react';

import { render } from '@testing-library/react';

import Theme from 'src/ui/Theme';

/** Renders inside the Mantine provider, which every component of src/ui needs. */
export function renderWithTheme(ui: ReactElement) {
  return render(ui, { wrapper: Theme });
}
