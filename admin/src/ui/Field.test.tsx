import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import Field from './Field';
import Theme from './Theme';

describe('Field', () => {
  it('should keep a stored value that is no longer a choice', () => {
    render(
      <Theme>
        <Field input="select" label="Type" onChange={vi.fn()} options={{ COUNTRY: 'Country' }} value="CONTINENT" />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Type' }));

    expect(screen.getAllByRole('option', { hidden: true }).map((option) => option.textContent)).toStrictEqual([
      'CONTINENT',
      'Country',
    ]);
  });
});
