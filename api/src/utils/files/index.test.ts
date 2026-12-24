/** URLs of the resources served by the API, and the files read at runtime (RESOURCES_DIR is resources.fixtures). */
import { describe, expect, it, vi } from 'vitest';

import { getDocumentUrl, getImageUrl, readJson, readRelativeFile, readRelativeJson } from './index.ts';

describe('resource URLs', () => {
  it.each([
    [getImageUrl, 'placeholder.png', 'http://localhost:3000/images/placeholder.png'],
    [getImageUrl, '/placeholder.png', 'http://localhost:3000/images/placeholder.png'],
    [getDocumentUrl, '/resume.pdf', 'http://localhost:3000/documents/resume.pdf'],
  ])('%o builds the URL of %s without a double slash', (getUrl, name, expected) => {
    const warn = vi.spyOn(console, 'warn');

    expect(getUrl(name)).toBe(expected);
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([getImageUrl, getDocumentUrl])('%o warns outside production when the file does not exist', (getUrl) => {
    const warn = vi.spyOn(console, 'warn').mockReturnValue();

    expect(getUrl('missing.png')).toMatch(/\/missing\.png$/);
    expect(warn).toHaveBeenCalledWith('File: missing.png, does not exist !');
  });
});

describe('file reading', () => {
  it('reads a path relative to the folder of the module, src/utils/files', () => {
    expect(readRelativeFile('../buffer/index.ts')).toContain('export const float32Buffer');
    expect(readRelativeJson('../../../package.json')).toMatchObject({ type: 'module' });
  });

  it('reads a path relative to NODE_APP_PATH, the api folder', () => {
    expect(readJson('resources.fixtures/LLM/knowledges.json')).toContainEqual(
      expect.objectContaining({ key: 'identity' }),
    );
  });
});
