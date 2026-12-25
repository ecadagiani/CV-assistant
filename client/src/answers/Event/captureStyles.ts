import styled from 'styled-components';

import { Footer } from './cardStyles';

export const Captures = styled.div<{ $isAlone: boolean }>`
  --shape: ${({ $isAlone }) => ($isAlone ? '16 / 9' : '16 / 10')};
  --shown-part: ${({ $isAlone }) => ($isAlone ? 'center' : 'top')};

  display: grid;
  grid-template-columns: repeat(${({ $isAlone }) => ($isAlone ? 1 : 'var(--captures-per-row, 3)')}, minmax(0, 1fr));
  gap: 0.5rem;
  margin-top: 0.75rem;

  + ${Footer} {
    margin-top: 0.75rem;
  }
`;

export const Thumbnail = styled.button`
  position: relative;
  aspect-ratio: var(--shape);
  overflow: hidden;
  border: 1px solid var(--rule);
  background: var(--active);
  cursor: zoom-in;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: var(--shown-part);
  }

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--picture-shade);
  }

  @media (hover: hover) {
    &:hover {
      border-color: var(--ink-1);
    }
  }
`;

/** Fits in the smallest thumbnail, on three short lines. */
export const Failure = styled.span`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 0 4px;
  color: var(--ink-1);
  font-size: var(--t-small);
  line-height: 1rem;
  text-wrap: balance;
`;

/** Over the last thumbnail, which this number includes. */
export const LeftOutCount = styled.span`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--ground) 86%, transparent);
  color: var(--ink-1);
  font-size: var(--t-body);
  font-weight: 700;
`;
