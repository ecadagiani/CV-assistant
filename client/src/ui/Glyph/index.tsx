import type { GlyphName } from './glyphs';

import { GLYPHS } from './glyphs';
import * as Styled from './styles';

/** An icon beside a text, or in a control with a name: hidden from screen readers, which would say its Unicode name. */
function Glyph({ name }: { name: GlyphName }) {
  return <Styled.Glyph aria-hidden="true">{GLYPHS[name]}</Styled.Glyph>;
}

export default Glyph;
