import type { RecordJSON, ShowPropertyProps } from 'adminjs';

import { ValueGroup } from '@adminjs/design-system';
import { ViewHelpers } from 'adminjs';
import React, { useMemo } from 'react';

import { restructureObject } from '../../utils/restructureObject/index.ts';
import { StyledLink } from '../components/styledLink.ts';

function ConversationList({ property, record }: Pick<ShowPropertyProps, 'property' | 'record'>) {
  const conversations = useMemo(
    () =>
      // AdminJS gives the populated conversations under the keys conversations.0, conversations.1, and so on
      (restructureObject(record.populated)['conversations'] as RecordJSON[]).map((conversation) => {
        const { messages } = restructureObject(conversation.params);
        return { ...conversation, messageCount: Array.isArray(messages) ? messages.length : 0 };
      }),
    [record.populated],
  );

  const h = new ViewHelpers();
  return (
    <ol className="conversations-list">
      {conversations.map((conversation, index) => {
        const href = h.recordActionUrl({
          actionName: 'show',
          recordId: conversation.id,
          resourceId: String(property.reference),
        });
        // The params of a record: AdminJS types them as any
        const createdAt = new Date(conversation.params['createdAt'] as string);
        const updatedAt = new Date(conversation.params['updatedAt'] as string);
        return (
          <li className="conversations-item" key={conversation.id}>
            <span className="conversations-item-index">{index + 1}</span>
            <ValueGroup label="Conversation">
              <StyledLink to={href} variant="text">
                {conversation.id}
              </StyledLink>
            </ValueGroup>
            <ValueGroup label="messages" value={conversation.messageCount} />
            <ValueGroup label="createdAt" value={createdAt.toLocaleString()} />
            <ValueGroup label="updatedAt" value={updatedAt.toLocaleString()} />
          </li>
        );
      })}
    </ol>
  );
}

export default ConversationList;
