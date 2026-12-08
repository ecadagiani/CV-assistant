import type { RecordJSON, ShowPropertyProps } from 'adminjs';

import { Badge, ValueGroup } from '@adminjs/design-system';
import { ViewHelpers } from 'adminjs';
import React, { useMemo } from 'react';

import { restructureObject } from '../../utils/restructureObject/index.ts';
import { StyledLink } from '../components/styledLink.ts';

function MessagesList({ property, record }: Pick<ShowPropertyProps, 'property' | 'record'>) {
  const messages = useMemo(
    // AdminJS gives the populated messages under the keys messages.0, messages.1, and so on
    () => restructureObject(record.populated)['messages'] as RecordJSON[] | undefined,
    [record.populated],
  );

  const h = new ViewHelpers();
  return (
    <ol className="messages-list">
      {(messages ?? []).map((message, index) => {
        const href = h.recordActionUrl({
          actionName: 'show',
          recordId: message.id,
          resourceId: String(property.reference),
        });
        return (
          <li className="messages-item" key={message.id}>
            <span className="messages-item-index">{index + 1}</span>
            <ValueGroup label="Message">
              <StyledLink to={href} variant="text">
                {message.id}
              </StyledLink>
            </ValueGroup>
            <ValueGroup label="questionId">
              <Badge variant="default">{message.params['questionId']}</Badge>
            </ValueGroup>
            <ValueGroup label="responseId">
              <Badge variant="default">{message.params['responseId']}</Badge>
            </ValueGroup>
          </li>
        );
      })}
    </ol>
  );
}

export default MessagesList;
