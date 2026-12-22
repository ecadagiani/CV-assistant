import type { ComponentPropsWithRef } from 'react';

import type { GlyphName } from 'src/components/Glyph/glyphs';

import Glyph from 'src/components/Glyph';

import * as Styled from './styles';

type ButtonProps = {
  /** The sign after the text. */
  glyph?: GlyphName | undefined;
} & ComponentPropsWithRef<'button'>;

/** A button with a text. It does not send the form it is in, unless its `type` says so. */
function Button({ children, glyph, type = 'button', ...props }: ButtonProps) {
  return (
    <Styled.Button {...props} type={type}>
      <Styled.Box>
        {children}
        {glyph && <Glyph name={glyph} />}
      </Styled.Box>
    </Styled.Button>
  );
}

export default Button;
