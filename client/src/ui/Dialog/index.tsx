import type { ReactNode } from 'react';

import DialogFrame from './DialogFrame';
import * as Styled from './styles';

type DialogProps = {
  children: ReactNode;
  /** Called once the dialog is closed: its parent then stops rendering it. */
  onClose: () => void;
  /** Under the title: a date, for example. */
  subtitle?: ReactNode;
  title: string;
};

/** A text over the page, whose title stays in view while it scrolls. Open while it is mounted. */
function Dialog({ children, onClose, subtitle, title }: DialogProps) {
  return (
    <DialogFrame
      header={
        <Styled.Heading>
          <Styled.Title>{title}</Styled.Title>
          {subtitle && <Styled.Subtitle>{subtitle}</Styled.Subtitle>}
        </Styled.Heading>
      }
      label={title}
      onClose={onClose}
    >
      {/* tabIndex: in Safari, the keyboard only scrolls what can take the focus */}
      <Styled.Body tabIndex={0}>{children}</Styled.Body>
    </DialogFrame>
  );
}

export default Dialog;
