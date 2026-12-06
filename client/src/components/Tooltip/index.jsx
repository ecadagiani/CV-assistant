import PropTypes from 'prop-types';
import { Tooltip as RTooltip } from 'react-tooltip';

import { FONT_SIZE, SHADOWS } from 'src/styles';

function Tooltip({ children, content, id, style, ...rest }) {
  return (
    <RTooltip
      content={content}
      id={id}
      style={{
        boxShadow: SHADOWS.large,
        fontSize: FONT_SIZE.small,
        maxWidth: '80vw',
        zIndex: 1000,
        ...style,
      }}
      {...rest}
    >
      {children}
    </RTooltip>
  );
}

Tooltip.propTypes = {
  children: PropTypes.node,
  content: PropTypes.string,
  id: PropTypes.string.isRequired,
  style: PropTypes.objectOf(PropTypes.oneOfType([PropTypes.string, PropTypes.number])),
};

export default Tooltip;
