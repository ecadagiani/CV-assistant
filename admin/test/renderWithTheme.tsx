import type { ReactElement } from 'react';

import { render } from '@testing-library/react';

import Theme from 'src/components/Theme';

/** Renders inside the Mantine provider, which every component of src/components needs. */
export function renderWithTheme(ui: ReactElement) {
  return render(ui, { wrapper: Theme });
}
