import { ValueGroup } from '@adminjs/design-system';
import PropTypes from 'prop-types';
import React from 'react';

function ChatLink({ property, record }) {
  const { frontUrl, idKey = 'user', queryKey = 'userId' } = property.props;
  const id = record.params[idKey];
  const link = `${frontUrl}?${queryKey}="${id}"&allConversations=true&incognito=true`;
  return (
    <ValueGroup label="Chat link for user">
      <a aria-label="Open chat in new tab" href={link} rel="noreferrer" target="_blank">
        {link}
      </a>
    </ValueGroup>
  );
}

ChatLink.propTypes = {
  property: PropTypes.shape({
    props: PropTypes.shape({
      frontUrl: PropTypes.string.isRequired,
      idKey: PropTypes.string,
      queryKey: PropTypes.string,
    }),
  }).isRequired,
  record: PropTypes.shape({
    params: PropTypes.object,
  }).isRequired,
};

export default ChatLink;
