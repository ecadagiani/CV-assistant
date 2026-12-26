import type { ComponentPropsWithRef } from 'react';

import type { GlyphName } from 'src/ui/Glyph/glyphs';

import Glyph from 'src/ui/Glyph';

import * as Styled from './styles';

type GlyphButtonProps = {
  glyph: GlyphName;
  /** What the button does, for a screen reader: an icon has no name. */
  label: string;
} & Omit<ComponentPropsWithRef<'button'>, 'aria-label' | 'children'>;

/** An icon button. It submits its form only when its `type` says so. */
function GlyphButton({ glyph, label, type = 'button', ...props }: GlyphButtonProps) {
  return (
    <Styled.GlyphButton {...props} aria-label={label} type={type}>
      <Glyph name={glyph} />
    </Styled.GlyphButton>
  );
}

export default GlyphButton;
