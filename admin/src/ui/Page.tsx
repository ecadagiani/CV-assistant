import type { ReactNode } from 'react';

import { Anchor, Group, Stack, Text, Title } from '@mantine/core';

type Props = {
  /** Buttons on the right of the title. */
  actions?: ReactNode;
  /** The screen one level up, shown above the title. */
  back?: { href: string; label: string };
  children: ReactNode;
  /** A short line under the title, such as a count. */
  subtitle?: ReactNode;
  title: ReactNode;
};

/**
 * The frame of a screen: its title, its actions, then its content.
 */
function Page({ actions, back, children, subtitle, title }: Props) {
  return (
    <Stack gap="lg">
      <Stack gap={4}>
        {back && (
          <Anchor c="dimmed" href={back.href} size="sm">
            ← {back.label}
          </Anchor>
        )}
        <Group align="flex-end" justify="space-between" wrap="wrap">
          <Stack gap={2} miw={0}>
            <Title order={2} style={{ overflowWrap: 'anywhere' }}>
              {title}
            </Title>
            {subtitle !== undefined && (
              <Text c="dimmed" size="sm">
                {subtitle}
              </Text>
            )}
          </Stack>
          {actions && <Group gap="xs">{actions}</Group>}
        </Group>
      </Stack>
      {children}
    </Stack>
  );
}

export default Page;
