import type { ComponentPropsWithRef } from 'react';

import type { GlyphName } from 'src/components/Glyph/glyphs';

import Glyph from 'src/components/Glyph';

import * as Styled from './styles';

type GlyphButtonProps = {
  glyph: GlyphName;
  /** What the button does: its name for a screen reader, since the sign alone has none. */
  label: string;
} & Omit<ComponentPropsWithRef<'button'>, 'aria-label' | 'children'>;

/** A button that shows a sign alone. It does not send the form it is in, unless its `type` says so. */
function GlyphButton({ glyph, label, type = 'button', ...props }: GlyphButtonProps) {
  return (
    <Styled.GlyphButton {...props} aria-label={label} type={type}>
      <Glyph name={glyph} />
    </Styled.GlyphButton>
  );
}

export default GlyphButton;
