import type { ReactNode } from 'react';

import { Button as MantineButton } from '@mantine/core';

const VARIANTS = { primary: 'filled', secondary: 'default', subtle: 'subtle' } as const;

type Props = {
  children: ReactNode;
  /** Red: the action deletes. */
  danger?: boolean;
  disabled?: boolean;
  /** Renders a link that looks like a button. */
  href?: string;
  /** Shows a spinner and refuses clicks. */
  isLoading?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'xs';
  type?: 'button' | 'submit';
  /** primary: the one main action of a view; secondary: outlined; subtle: text only, for row actions. */
  variant?: keyof typeof VARIANTS;
};

/**
 * A button, or a link styled as one.
 */
function Button({
  children,
  danger = false,
  disabled = false,
  href,
  isLoading = false,
  onClick,
  size = 'sm',
  type = 'button',
  variant = 'secondary',
}: Props) {
  const common = {
    ...(danger && { color: 'red' }),
    size,
    variant: VARIANTS[variant],
  };
  if (href !== undefined) {
    return (
      <MantineButton component="a" href={href} {...common}>
        {children}
      </MantineButton>
    );
  }
  return (
    <MantineButton disabled={disabled} loading={isLoading} onClick={onClick} type={type} {...common}>
      {children}
    </MantineButton>
  );
}

export default Button;
