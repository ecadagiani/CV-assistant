import styled from 'styled-components';

import { noteStyle } from 'src/styles/note';

/** The lines keep a length that reads well, but where Exchange lets them have the whole column. */
export const Answer = styled.div<{ $isNote: boolean; $isPrepared: boolean }>`
  position: relative;
  max-width: var(--text-width, 62ch);

  /* not for the text of the AI, which grows under the eyes of its reader: a better break would move its words */
  text-wrap: ${({ $isPrepared }) => ($isPrepared ? 'pretty' : 'wrap')};

  ${({ $isNote }) => $isNote && noteStyle}
`;

/**
 * One small line, 4 px under the text, as high as a finger needs. What is more than the line goes over the free room
 * under it.
 */
export const OriginButton = styled.button`
  --line: calc(4px + var(--t-small-line));

  display: block;
  height: var(--target);
  margin-bottom: calc(var(--line) - var(--target));
  padding: 4px 0 calc(var(--target) - var(--line));
  border: 0;
  background: none;
  cursor: pointer;

  ${noteStyle}

  &:focus-visible {
    text-decoration: underline;
    text-underline-offset: 0.22em;
  }

  @media (hover: hover) {
    &:hover {
      text-decoration: underline;
      text-underline-offset: 0.22em;
    }
  }
`;

export const Explanation = styled.p`
  /* over what is left of the button: the text can be selected */
  position: relative;
  margin-top: 4px;
  text-wrap: pretty;

  ${noteStyle}
`;
