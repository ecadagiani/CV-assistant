import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import AnswerFile from '.';

describe('AnswerFile', () => {
  it.each(['pdf', 'application/pdf'])('should name the file and its type when the server sends "%s"', (fileType) => {
    render(<AnswerFile file={{ fileType, name: 'boats.pdf', url: 'https://example.test/boats.pdf' }} />);

    expect(screen.getByRole('link', { name: 'Download boats.pdf, PDF' }).textContent).toBe('boats.pdfPDF↓');
  });

  it('should download the file without leaving the conversation', () => {
    render(<AnswerFile file={{ fileType: 'pdf', name: 'boats.pdf', url: 'https://example.test/boats.pdf' }} />);

    const link = screen.getByRole<HTMLAnchorElement>('link');
    expect(link.href).toBe('https://example.test/boats.pdf');
    expect(link.hasAttribute('download')).toBe(true);
    expect(link.target).toBe('_blank');
  });
});
