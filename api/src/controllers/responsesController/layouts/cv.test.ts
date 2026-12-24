import { describe, expect, it } from 'vitest';

import { cv } from './cv.ts';

describe('cv', () => {
  it('should give the URL of the file', () => {
    const responses = cv.build({}, 'en');

    expect(responses).toStrictEqual([
      {
        content: { fileType: 'pdf', name: 'resume.pdf', url: 'http://localhost:3000/documents/resume.pdf' },
        type: 'FILE',
      },
    ]);
  });

  it('should refuse a language that has no file', () => {
    expect(() => cv.build({}, 'de')).toThrow('The file resume.pdf has no URL in de');
  });
});
