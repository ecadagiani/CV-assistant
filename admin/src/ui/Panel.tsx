import type { ReactNode } from 'react';

import { Group, Paper, Stack, Title } from '@mantine/core';
import { useId } from 'react';

type PanelProps = {
  children: ReactNode;
  /** The buttons at the bottom right. */
  footer?: ReactNode;
  /** As wide as a form, on a wide screen. */
  narrow?: boolean;
  /** Names it for a screen reader too. */
  title?: string | undefined;
};

/** A bordered part of a page. */
function Panel({ children, footer, narrow = false, title }: PanelProps) {
  const titleId = useId();
  return (
    <Paper
      p="md"
      withBorder
      {...(narrow && { maw: 720 })}
      {...(title && { 'aria-labelledby': titleId, component: 'section' })}
    >
      <Stack gap="md">
        {title && (
          <Title id={titleId} order={3} size="h4">
            {title}
          </Title>
        )}
        {children}
        {footer && (
          <Group gap="xs" justify="flex-end">
            {footer}
          </Group>
        )}
      </Stack>
    </Paper>
  );
}

export default Panel;
