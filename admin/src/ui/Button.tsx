import type { ReactNode } from 'react';

import { Button as MantineButton } from '@mantine/core';

const VARIANTS = { primary: 'filled', secondary: 'default', subtle: 'subtle' } as const;

type ButtonProps = {
  children: ReactNode;
  /** Makes it a link that looks like a button. */
  href?: string;
  /** Shows a spinner and refuses the clicks. */
  isLoading?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'xs';
  type?: 'button' | 'submit';
  /** `primary` for the main action of a screen, `subtle` for the ones that repeat. */
  variant?: keyof typeof VARIANTS;
};

function Button({
  children,
  href,
  isLoading = false,
  onClick,
  size = 'sm',
  type = 'button',
  variant = 'secondary',
}: ButtonProps) {
  if (href !== undefined) {
    return (
      <MantineButton component="a" href={href} size={size} variant={VARIANTS[variant]}>
        {children}
      </MantineButton>
    );
  }
  return (
    <MantineButton loading={isLoading} onClick={onClick} size={size} type={type} variant={VARIANTS[variant]}>
      {children}
    </MantineButton>
  );
}

export default Button;
