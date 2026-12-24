import type { ReactNode } from 'react';

import { useTranslation } from 'react-i18next';

import HiddenText from 'src/components/HiddenText';

import * as Styled from './styles';

/** A link to another site, which keeps the conversation open, or to an email address. */
function TextLink({ children, href }: { children?: ReactNode; href?: string | undefined }) {
  const { t } = useTranslation();

  // react-markdown empties an address that could run a script
  if (!href) return children;
  if (href.startsWith('mailto:')) return <Styled.Link href={href}>{children}</Styled.Link>;
  return (
    <Styled.Link href={href} rel="noopener" target="_blank">
      {children}
      <HiddenText> {t('(new tab)')}</HiddenText>
    </Styled.Link>
  );
}

export default TextLink;
