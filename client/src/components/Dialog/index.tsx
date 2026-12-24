import type { ReactNode } from 'react';

import DialogFrame from './DialogFrame';
import * as Styled from './styles';

type DialogProps = {
  children: ReactNode;
  /** The dialog is closed: the parent stops rendering it. */
  onClose: () => void;
  /** What stands under the title, a date for example. */
  subtitle?: ReactNode;
  title: string;
};

/** A text over the page: its title stays, the rest scrolls. It is open while it is mounted. */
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
      {/* tabIndex: Safari scrolls with the keyboard only what can take the focus */}
      <Styled.Body tabIndex={0}>{children}</Styled.Body>
    </DialogFrame>
  );
}

export default Dialog;
