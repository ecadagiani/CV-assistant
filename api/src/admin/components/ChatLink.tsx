import type { ShowPropertyProps } from 'adminjs';

import { ValueGroup } from '@adminjs/design-system';
import React from 'react';

/** The props a resource gives to the property: where the chat is, and which param holds the id. */
interface ChatLinkOptions {
  frontUrl: string;
  idKey?: string | undefined;
  queryKey?: string | undefined;
}

function ChatLink({ property, record }: Pick<ShowPropertyProps, 'property' | 'record'>) {
  // The props that the resource gives to this property: AdminJS types them as any
  const { frontUrl, idKey = 'user', queryKey = 'userId' } = property.props as ChatLinkOptions;
  const id = String(record.params[idKey]);
  const link = `${frontUrl}?${queryKey}="${id}"&allConversations=true&incognito=true`;
  return (
    <ValueGroup label="Chat link for user">
      <a aria-label="Open chat in new tab" href={link} rel="noreferrer" target="_blank">
        {link}
      </a>
    </ValueGroup>
  );
}

export default ChatLink;
