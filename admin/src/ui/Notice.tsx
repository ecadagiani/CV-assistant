import type { ReactNode } from 'react';

import { Alert, Box } from '@mantine/core';

const COLORS = { error: 'red', info: 'blue', success: 'teal' } as const;

type NoticeProps = {
  /** The buttons under the message. */
  actions?: ReactNode;
  children: ReactNode;
  /** Adds a button that closes the notice. */
  onClose?: () => void;
  title?: string;
  tone?: keyof typeof COLORS;
};

/** A message that stands out from the page. */
function Notice({ actions, children, onClose, title, tone = 'info' }: NoticeProps) {
  return (
    <Alert
      color={COLORS[tone]}
      role={tone === 'error' ? 'alert' : 'status'}
      title={title}
      variant="light"
      {...(onClose && { onClose, withCloseButton: true })}
    >
      {children}
      {actions && <Box mt="sm">{actions}</Box>}
    </Alert>
  );
}

export default Notice;
