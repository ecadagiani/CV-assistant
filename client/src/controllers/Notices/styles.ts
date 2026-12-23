import styled from 'styled-components';

export const Notice = styled.p`
  display: flex;
  align-items: center;
  min-height: var(--target);
  color: var(--ink-1);
  font-size: var(--t-ui);
  line-height: var(--t-ui-line);

  &:empty {
    min-height: 0;
  }
`;
