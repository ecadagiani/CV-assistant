import type { ReactNode } from 'react';

import { AppShell, Burger, Group, NavLink, ScrollArea, Stack, Text, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { createContext, use } from 'react';

// lets a menu item close the menu that a phone opened with the burger
const CloseMenuContext = createContext<() => void>(() => undefined);

type ShellProps = {
  children: ReactNode;
  /** Pinned at the bottom of the menu, such as the logout button. */
  footer?: ReactNode;
  /** The menu: ShellNavItem and ShellNavGroup. */
  navigation: ReactNode;
  title: string;
};

/**
 * The frame of the signed-in admin: a header, a side menu that collapses behind a burger on a phone, and the screen.
 */
export function Shell({ children, footer, navigation, title }: ShellProps) {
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
        {footer && <AppShell.Section pt="xs">{footer}</AppShell.Section>}
      </AppShell.Navbar>
      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  );
}

/**
 * A titled group of menu items.
 */
export function ShellNavGroup({ children, label }: { children: ReactNode; label: string }) {
  return (
    <Stack gap={2}>
      <Text c="dimmed" fw={600} px="sm" size="xs" tt="uppercase">
        {label}
      </Text>
      {children}
    </Stack>
  );
}

/**
 * A link of the menu, highlighted when it leads to the current screen.
 */
export function ShellNavItem({ active, href, label }: { active: boolean; href: string; label: string }) {
  const closeMenu = use(CloseMenuContext);
  return (
    <NavLink
      active={active}
      aria-current={active ? 'page' : undefined}
      href={href}
      label={label}
      onClick={closeMenu}
      variant="light"
    />
  );
}
