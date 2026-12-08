import type { ITooltip } from 'react-tooltip';

import { Tooltip as RTooltip } from 'react-tooltip';

import { FONT_SIZE, SHADOWS } from 'src/styles';

function Tooltip({ children, content, id, style, ...rest }: { id: string } & ITooltip) {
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

export default Tooltip;
