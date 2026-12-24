import { expect, it } from 'vitest';

import { unescapeHtml } from './unescapeHtml.ts';

it.each([
  ['Is &lt;b&gt;O&#39;Neil&lt;/b&gt; &amp; co &quot;here&quot;?', 'Is <b>O\'Neil</b> & co "here"?'],
  // decoded once: the visitor wrote the entity itself
  ['How do I write &amp;lt; in HTML?', 'How do I write &lt; in HTML?'],
  ['R&D &nbsp; & more;', 'R&D &nbsp; & more;'],
])('decodes %j', (escaped, text) => {
  expect(unescapeHtml(escaped)).toBe(text);
});
