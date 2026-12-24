import type { GlyphName } from './glyphs';

import { GLYPHS } from './glyphs';
import * as Styled from './styles';

/** A sign beside a text, or in a control with a name. A screen reader would say what Unicode calls it: it is hidden. */
function Glyph({ name }: { name: GlyphName }) {
  return <Styled.Glyph aria-hidden="true">{GLYPHS[name]}</Styled.Glyph>;
}

export default Glyph;
