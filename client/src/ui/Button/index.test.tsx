import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Button from '.';

describe('Button', () => {
  it('should not submit its form when it has no type', () => {
    render(<Button>Cancel</Button>);

    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Cancel' }).type).toBe('button');
  });

  it('should submit its form when its type says so', () => {
    render(<Button type="submit">Send</Button>);

    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Send' }).type).toBe('submit');
  });
});
