import type { GlyphName } from './glyphs';

import { GLYPHS } from './glyphs';
import * as Styled from './styles';

/** A sign beside a text, or in a control that has a name: hidden from screen readers, which would read its Unicode name. */
function Glyph({ name }: { name: GlyphName }) {
  return <Styled.Glyph aria-hidden="true">{GLYPHS[name]}</Styled.Glyph>;
}

export default Glyph;
