import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Button from '.';

describe('Button', () => {
  it('should not send the form it is in', () => {
    render(<Button>Cancel</Button>);

    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Cancel' }).type).toBe('button');
  });

  it('should send the form it is in when its type says so', () => {
    render(<Button type="submit">Send</Button>);

    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Send' }).type).toBe('submit');
  });
});
