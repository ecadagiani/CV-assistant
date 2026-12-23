import type { ReactNode } from 'react';

import { useIntentLinkHandler } from './intentLinkContext';
import * as Styled from './styles';

/** The attributes of the `:intent-link[...]{...}` markdown directive: all strings. */
type IntentLinkProps = {
  autoSend?: string | undefined;
  children?: ReactNode;
  input: string;
  payload?: string | undefined;
};

function IntentLink({ autoSend: autoSendAttribute = 'true', children, input, payload }: IntentLinkProps) {
  const autoSend = autoSendAttribute === 'true';
  const onIntentLink = useIntentLinkHandler();

  if (!onIntentLink) return children;

  const onClick = () => {
    onIntentLink({ autoSend, input, payload });
  };

  return (
    <Styled.IntentLink onClick={onClick} type="button">
      {children}
    </Styled.IntentLink>
  );
}

export default IntentLink;
