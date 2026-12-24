import type { ReactNode } from 'react';

import { Anchor } from '@mantine/core';

type LinkProps = {
  children: ReactNode;
  /** Opens a page outside the admin, in a new tab. */
  external?: boolean;
  href: string;
};

function Link({ children, external = false, href }: LinkProps) {
  return (
    <Anchor href={href} {...(external && { rel: 'noreferrer', target: '_blank' })}>
      {children}
    </Anchor>
  );
}

export default Link;
