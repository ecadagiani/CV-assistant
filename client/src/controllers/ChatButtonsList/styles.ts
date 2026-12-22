import styled from 'styled-components';

import Button from 'src/components/Button';
import { DEVICE, GUTTER } from 'src/styles';

export const ButtonContainer = styled.div`
  display: flex;
  gap: ${GUTTER};
  flex-wrap: nowrap;
  justify-content: flex-start;
  align-items: stretch;
  padding-bottom: ${GUTTER};
  overflow-x: auto;

  &::-webkit-scrollbar {
    display: none;
  }

  -ms-overflow-style: none;
  scrollbar-width: none;

  @media ${DEVICE.tablet} {
    flex-wrap: wrap;
    justify-content: flex-start;
    align-items: center;
  }
`;

export const Reply = styled(Button)`
  flex-shrink: 0;
  max-width: min(100%, 18rem);

  @media ${DEVICE.tablet} {
    max-width: 100%;
  }

  ${({ theme }) =>
    theme.isBigFont &&
    `
    &:not(:first-child) {
      display: none;
    }
  `}
`;
