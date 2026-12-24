import type { ReactNode } from 'react';

import { AppShell, Burger, Group, ScrollArea, Stack, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';

import { CloseMenuContext } from './closeMenuContext';

type ShellProps = {
  children: ReactNode;
  /** Pinned at the bottom of the menu. */
  footer: ReactNode;
  /** The menu: NavItem and NavGroup. */
  navigation: ReactNode;
  title: string;
};

/** The frame of the admin: a header, a side menu, behind a burger on a phone, and the screen. */
function Shell({ children, footer, navigation, title }: ShellProps) {
  const [isMenuOpen, { close, toggle }] = useDisclosure(false);
  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ breakpoint: 'sm', collapsed: { mobile: !isMenuOpen }, width: 240 }}
      padding="lg"
    >
      <AppShell.Header>
        <Group h="100%" px="md">
          <Burger aria-label="Menu" hiddenFrom="sm" onClick={toggle} opened={isMenuOpen} size="sm" />
          <Title order={1} size="h4">
            {title}
          </Title>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="xs">
        <AppShell.Section component={ScrollArea} grow>
          <CloseMenuContext value={close}>
            <nav aria-label="Main">
              <Stack gap="md">{navigation}</Stack>
            </nav>
          </CloseMenuContext>
        </AppShell.Section>
        <AppShell.Section pt="xs">{footer}</AppShell.Section>
      </AppShell.Navbar>
      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  );
}

export default Shell;
