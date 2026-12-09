import type { ReactNode } from 'react';

import { Alert, Box } from '@mantine/core';

const COLORS = { error: 'red', info: 'blue', success: 'teal' } as const;

type Props = {
  /** Buttons under the message, such as a retry. */
  actions?: ReactNode;
  children: ReactNode;
  /** Shows a close button that calls it. */
  onClose?: () => void;
  title?: string;
  tone?: keyof typeof COLORS;
};

/**
 * A message box: an error of the API, the result of an action, a placeholder.
 */
function Notice({ actions, children, onClose, title, tone = 'info' }: Props) {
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
