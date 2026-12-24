import type { ReactNode } from 'react';

import { useIntentLinkHandler } from './intentLinkContext';
import * as Styled from './styles';

/** The attributes of `:intent-link[…]{…}`, which are all strings. */
type IntentLinkProps = {
  autoSend?: string | undefined;
  children?: ReactNode;
  input: string;
  payload?: string | undefined;
};

/** Words of a text that ask a question for the visitor when they are pressed. */
function IntentLink({ autoSend = 'true', children, input, payload }: IntentLinkProps) {
  const onIntentLink = useIntentLinkHandler();

  if (!onIntentLink) return children;
  return (
    <Styled.IntentLink
      onClick={() => {
        onIntentLink({ autoSend: autoSend === 'true', input, payload });
      }}
      type="button"
    >
      {children}
    </Styled.IntentLink>
  );
}

export default IntentLink;
