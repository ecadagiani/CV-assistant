import styled from 'styled-components';

import { FONT_FAMILY, GUTTER } from 'src/styles';

export const AppErrorContainer = styled.div`
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: ${GUTTER};
  padding: ${GUTTER};
  font-family: ${FONT_FAMILY};
  text-align: center;
`;
