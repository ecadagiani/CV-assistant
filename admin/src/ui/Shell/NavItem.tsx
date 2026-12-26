import { NavLink } from '@mantine/core';
import { useContext } from 'react';

import { CloseMenuContext } from './closeMenuContext';

/** A link of the menu. */
function NavItem({ href, isCurrent, label }: { href: string; isCurrent: boolean; label: string }) {
  const closeMenu = useContext(CloseMenuContext);
  return (
    <NavLink
      active={isCurrent}
      aria-current={isCurrent ? 'page' : undefined}
      href={href}
      label={label}
      onClick={closeMenu}
      variant="light"
    />
  );
}

export default NavItem;
