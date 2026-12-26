import type { ReactNode } from 'react';

import { Anchor, Group, Stack, Title } from '@mantine/core';

import Caption from './Caption';

type PageProps = {
  /** The buttons at the right of the title. */
  actions?: ReactNode;
  /** The screen one level up. */
  back?: { href: string; label: string };
  children: ReactNode;
  subtitle?: string | undefined;
  title: string;
};

/** The frame of a screen: its title, its actions, its content. */
function Page({ actions, back, children, subtitle, title }: PageProps) {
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
            {subtitle && <Caption>{subtitle}</Caption>}
          </Stack>
          {actions && <Group gap="xs">{actions}</Group>}
        </Group>
      </Stack>
      {children}
    </Stack>
  );
}

export default Page;
