import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import AnswerFile from './index.tsx';

it.each(['pdf', 'application/pdf'])('names the file and its type, from %j, and downloads it', (fileType) => {
  render(<AnswerFile file={{ fileType, name: 'boats.pdf', url: 'https://example.test/boats.pdf' }} />);

  const link = screen.getByRole<HTMLAnchorElement>('link', { name: 'Download boats.pdf, PDF' });
  expect(link.href).toBe('https://example.test/boats.pdf');
  expect(link.hasAttribute('download')).toBe(true);
  expect(link.target).toBe('_blank');
  expect(link.rel).toBe('noopener');
  expect(screen.getByText('PDF')).toBeDefined();
});
