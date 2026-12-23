import { css } from 'styled-components';

import { TIMELINE_WIDTH } from '..';

export const timelineMessageContainerStyle = css`
  max-width: calc(${TIMELINE_WIDTH} - 25px);
  margin: 0 auto;
  width: 100%;
`;
