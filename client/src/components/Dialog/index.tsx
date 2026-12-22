import type { ReactNode } from 'react';

import DialogFrame from './DialogFrame';
import * as Styled from './styles';

type DialogProps = {
  children: ReactNode;
  /** The title. */
  label: string;
  /** The dialog is closed: the parent stops rendering it. */
  onClose: () => void;
};

/** A text over the page: its title stays, the rest scrolls. It is open while it is mounted. */
function Dialog({ children, label, onClose }: DialogProps) {
  return (
    <DialogFrame header={<Styled.Title>{label}</Styled.Title>} label={label} onClose={onClose}>
      <Styled.Body>{children}</Styled.Body>
    </DialogFrame>
  );
}

export default Dialog;
