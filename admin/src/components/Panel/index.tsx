import type { ReactNode } from 'react';

import { Group, Paper, Stack, Title } from '@mantine/core';

type Props = {
  children: ReactNode;
  /** Buttons at the bottom right, such as the submit button of a form. */
  footer?: ReactNode;
  /** Limits the width to a comfortable form or text column. */
  narrow?: boolean;
  title?: string | undefined;
};

/**
 * A bordered card that stacks its children: a section of a page, a form.
 */
function Panel({ children, footer, narrow = false, title }: Props) {
  return (
    <Paper p="md" withBorder {...(narrow && { maw: 720 })}>
      <Stack gap="md">
        {title && (
          <Title order={3} size="h4">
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
