import type { ComponentPropsWithRef } from 'react';

import * as Styled from './styles';

/** A text button. It submits its form only when its `type` says so. */
function Button({ children, type = 'button', ...props }: ComponentPropsWithRef<'button'>) {
  return (
    <Styled.Button {...props} type={type}>
      <Styled.Box>{children}</Styled.Box>
    </Styled.Button>
  );
}

export default Button;
