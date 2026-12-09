import type { ReactNode } from 'react';

import { Anchor } from '@mantine/core';

type Props = {
  children: ReactNode;
  /** Opens in a new tab: a page outside the admin, such as the chat. */
  external?: boolean;
  href: string;
};

/**
 * A text link: to another document of the admin, or to a page outside it.
 */
function Link({ children, external = false, href }: Props) {
  return (
    <Anchor href={href} {...(external && { rel: 'noreferrer', target: '_blank' })}>
      {children}
    </Anchor>
  );
}

export default Link;
