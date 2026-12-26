import { describe, expect, it, vi } from 'vitest';

import { getDocumentUrl, getImageUrl, readJson } from './files.ts';

describe('getImageUrl', () => {
  it.each(['placeholder.png', '/placeholder.png'])('should give the URL of the image when it is named %s', (name) => {
    const url = getImageUrl(name);

    expect(url).toBe('http://localhost:3000/images/placeholder.png');
  });

  it('should warn the developer when the file does not exist', () => {
    const warn = vi.spyOn(console, 'warn').mockReturnValue();

    getImageUrl('missing.png');

    expect(warn).toHaveBeenCalledWith('Missing resource file: images/missing.png');
  });

  it('should warn about nothing when the file exists', () => {
    const warn = vi.spyOn(console, 'warn').mockReturnValue();

    getImageUrl('placeholder.png');

    expect(warn).not.toHaveBeenCalled();
  });
});

describe('getDocumentUrl', () => {
  it('should give the URL of the document', () => {
    const url = getDocumentUrl('/resume.pdf');

    expect(url).toBe('http://localhost:3000/documents/resume.pdf');
  });
});

describe('readJson', () => {
  it('should read a file from its path in the api folder', () => {
    const knowledges = readJson('resources.fixtures/LLM/knowledges.json');

    expect(knowledges).toContainEqual(expect.objectContaining({ key: 'identity' }));
  });
});
