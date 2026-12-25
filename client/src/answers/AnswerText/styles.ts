import styled from 'styled-components';

import { underline } from 'src/styles/link';
import { noteStyle } from 'src/styles/note';

/** The lines keep a readable length, unless ExchangeFrame gives them the whole column. */
export const Answer = styled.div<{ $isNote: boolean; $isPrepared: boolean }>`
  position: relative;
  max-width: var(--text-width, 62ch);

  /* a text of the AI grows while it is read: better line breaks would move its words */
  ${({ $isPrepared }) => ($isPrepared ? 'text-wrap: pretty;' : '--title-wrap: wrap;')}

  ${({ $isNote }) => $isNote && noteStyle}
`;

/** A small line, 4 px under the text, that a finger can press: the rest of its height overlaps the space below. */
export const OriginButton = styled.button`
  --line: calc(4px + var(--t-small-line));

  display: block;
  height: var(--target);
  margin-bottom: calc(var(--line) - var(--target));
  padding: 4px 0 calc(var(--target) - var(--line));

  ${noteStyle}

  &:focus-visible {
    ${underline}
  }

  @media (hover: hover) {
    &:hover {
      ${underline}
    }
  }
`;

export const Explanation = styled.p`
  /* above the rest of the button, so that the text can be selected */
  position: relative;
  margin-top: 4px;
  text-wrap: pretty;

  ${noteStyle}
`;
