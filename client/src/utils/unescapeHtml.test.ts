import { describe, expect, it } from 'vitest';

import { unescapeHtml } from './unescapeHtml';

describe('unescapeHtml', () => {
  it('should decode the characters that the server escaped', () => {
    expect(unescapeHtml('Is &lt;b&gt;O&#39;Neil&lt;/b&gt; &amp; co &quot;here&quot;?')).toBe(
      'Is <b>O\'Neil</b> & co "here"?',
    );
  });

  it('should decode only once, for a visitor who wrote the code itself', () => {
    expect(unescapeHtml('How do I write &amp;lt; in HTML?')).toBe('How do I write &lt; in HTML?');
  });

  it('should leave the other codes as they are', () => {
    expect(unescapeHtml('R&D &nbsp; & more;')).toBe('R&D &nbsp; & more;');
  });
});
