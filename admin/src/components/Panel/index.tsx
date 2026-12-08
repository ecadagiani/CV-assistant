import type { ReactNode } from 'react';

import { Group, Paper, Stack, Title } from '@mantine/core';
import { useId } from 'react';

type Props = {
  children: ReactNode;
  /** Buttons at the bottom right, such as the submit button of a form. */
  footer?: ReactNode;
  /** Limits the width to a comfortable form or text column. */
  narrow?: boolean;
  title?: string | undefined;
};

/**
 * A bordered card that stacks its children: a section of a page, a form. With a title, it is a region named by it.
 */
function Panel({ children, footer, narrow = false, title }: Props) {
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
