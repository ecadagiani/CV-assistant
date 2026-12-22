import styled from 'styled-components';

import { DEVICE, GUTTER, SHADOWS } from 'src/styles';
import { buttonStyle } from 'src/styles/base/button';

export const ButtonContainer = styled.div`
  display: flex;
  gap: ${GUTTER};
  flex-wrap: nowrap;
  justify-content: flex-start;
  align-items: stretch;

  /* for shadow to escape from the container */
  margin: -20px;
  padding: 20px 20px calc(20px + ${GUTTER}) 20px;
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

export const Button = styled.button`
  ${buttonStyle}
  display: block;
  flex-shrink: 0;
  max-width: min(100%, 18rem);
  background-color: #fff;
  border-radius: 1.5rem;
  padding: calc(${GUTTER} * 0.6) calc(${GUTTER} * 1.2) calc(${GUTTER} * 0.6) calc(${GUTTER} * 1.2);
  box-shadow: ${SHADOWS.medium};
  text-wrap: balance;

  &:hover:not(:disabled) {
    box-shadow: ${SHADOWS.large};
  }

  &:disabled {
    cursor: not-allowed;
  }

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
